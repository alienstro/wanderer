import { BadGatewayException, ConflictException, Inject, Injectable, Logger, NotFoundException, type OnModuleInit } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { BillingCatalog, BillingMe, BillingProduct, BillingRedirect } from "@wanderer/shared";
import { ENV, type Env } from "../config/env.js";
import { USER_BANNED, type UserBannedEvent } from "../events/app-events.js";
import type { User } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { ENDED } from "./billing-sync.service.js";
import { DODO, type DodoClient, productEnergy, USER_KEY } from "./dodo.js";

const CATALOG_MS = 5 * 60 * 1000;

/** The shop: the products, the checkout, the plan of a user and the customer portal. */
@Injectable()
export class BillingService implements OnModuleInit {
  private readonly logger = new Logger(BillingService.name);
  private cache: { products: BillingProduct[]; until: number } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly emitter: EventEmitter2,
    @Inject(ENV) private readonly env: Env,
    @Inject(DODO) private readonly dodo: DodoClient | null,
  ) {}

  onModuleInit(): void {
    this.emitter.on(USER_BANNED, ({ userId }: UserBannedEvent) => this.stopRenewals(userId));
  }

  /** The Dodo products that have an energy amount, plans first, then from the lowest price. */
  async catalog(): Promise<BillingCatalog> {
    const { dodo } = this;
    if (!dodo) {
      return { products: [] };
    }
    if (!this.cache || this.cache.until < Date.now()) {
      const products = await this.call(async () => {
        const found: BillingProduct[] = [];
        for await (const product of dodo.products.list()) {
          const energy = productEnergy(product.metadata);
          if (energy > 0 && product.price && product.currency) {
            const { product_id: id, name, price, currency, is_recurring } = product;
            found.push({ id, kind: is_recurring ? "plan" : "pack", name: name ?? "Energy", price, currency, energy: energy / 100 });
          }
        }
        return found.sort((a, b) => b.kind.localeCompare(a.kind) || a.price - b.price);
      });
      this.cache = { products, until: Date.now() + CATALOG_MS };
    }
    return { products: this.cache.products };
  }

  /** Makes a Dodo checkout for one product. The server sets the user, so a buyer cannot name a different one. */
  async checkout(user: User, productId: string): Promise<BillingRedirect> {
    const product = (await this.catalog()).products.find(({ id }) => id === productId);
    const { dodo } = this;
    if (!product || !dodo) {
      throw new NotFoundException({ error: "not_found" });
    }
    if (product.kind === "plan" && (await this.livePlan(user.id))) {
      throw new ConflictException({ error: "plan_exists" });
    }
    const customer_id = await this.customerOf(dodo, user);
    const session = await this.call(() =>
      dodo.checkoutSessions.create({
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: { customer_id },
        metadata: { [USER_KEY]: user.id },
        return_url: `${this.env.WEB_ORIGIN}/pricing`,
      }),
    );
    if (!session.checkout_url) {
      throw new BadGatewayException({ error: "billing_unavailable" });
    }
    return { url: session.checkout_url };
  }

  async me(userId: string): Promise<BillingMe> {
    const [plan, customer] = await Promise.all([
      this.livePlan(userId),
      this.prisma.billingCustomer.findUnique({ where: { userId } }),
    ]);
    return {
      plan: plan && {
        onHold: plan.status !== "active",
        ending: plan.cancelAtPeriodEnd,
        periodEndsAt: plan.nextBillingAt.toISOString(),
      },
      hasPortal: this.dodo !== null && customer !== null,
    };
  }

  async portal(userId: string): Promise<BillingRedirect> {
    const { dodo } = this;
    const customer = await this.prisma.billingCustomer.findUnique({ where: { userId } });
    if (!dodo || !customer) {
      throw new NotFoundException({ error: "not_found" });
    }
    const return_url = `${this.env.WEB_ORIGIN}/settings`;
    const { link } = await this.call(() => dodo.customers.customerPortal.create(customer.dodoCustomerId, { return_url }));
    return { url: link };
  }

  /**
   * Ends each plan of the user at once, before the account goes away. An error stops the delete of the account,
   * because Dodo would charge a person who has no account.
   */
  async cancelPlans(userId: string): Promise<void> {
    await this.updatePlans(userId, { status: "cancelled" });
  }

  /** A banned user keeps the paid period and pays no more. A failure goes to the log, and the ban stays. */
  private async stopRenewals(userId: string): Promise<void> {
    try {
      await this.updatePlans(userId, { cancel_at_next_billing_date: true });
    } catch {
      this.logger.error({ msg: "The plan of a banned user still renews. Cancel it in Dodo Payments.", userId });
    }
  }

  private async updatePlans(userId: string, change: { status: "cancelled" } | { cancel_at_next_billing_date: true }): Promise<void> {
    const plans = await this.prisma.billingSubscription.findMany({ where: { userId, status: { notIn: ENDED } } });
    for (const { dodoSubscriptionId } of plans) {
      await this.call(async () => {
        if (!this.dodo) {
          throw new Error("The shop is off.");
        }
        await this.dodo.subscriptions.update(dodoSubscriptionId, change);
      });
    }
  }

  private livePlan(userId: string) {
    return this.prisma.billingSubscription.findFirst({ where: { userId, status: { notIn: [...ENDED, "pending"] } } });
  }

  /** The Dodo customer of the user. Two first checkouts at the same time keep the customer that was saved first. */
  private async customerOf(dodo: DodoClient, user: User): Promise<string> {
    const saved = await this.prisma.billingCustomer.findUnique({ where: { userId: user.id } });
    if (saved) {
      return saved.dodoCustomerId;
    }
    const created = await this.call(() => dodo.customers.create({ email: user.email, name: user.name }));
    const data = { userId: user.id, dodoCustomerId: created.customer_id };
    const row = await this.prisma.billingCustomer.upsert({ where: { userId: user.id }, create: data, update: {} });
    return row.dodoCustomerId;
  }

  /** A failed Dodo call gives 502, with no detail of Dodo in the answer. */
  private async call<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      this.logger.error({ msg: "Dodo Payments call failed", error: error instanceof Error ? error.message : "unknown" });
      throw new BadGatewayException({ error: "billing_unavailable" });
    }
  }
}
