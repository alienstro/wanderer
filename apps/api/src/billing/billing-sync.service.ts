import { Inject, Injectable, Logger } from "@nestjs/common";
import type DodoPayments from "dodopayments";
import { isUuid } from "../common/uuid.js";
import { changePackEnergy, setPlanEnergy } from "../energy/energy.service.js";
import type { BillingPayment, Prisma } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { DODO, type DodoClient, productEnergy, USER_KEY } from "./dodo.js";
import { paymentWorth } from "./payment-worth.js";

/** The states of a subscription that does not come back. In the other states, the user keeps the plan. */
export const ENDED = ["cancelled", "expired", "failed"];

/** Longer than three Dodo calls, because the lock must hold while the API reads the state from Dodo. */
const SYNC_TIMEOUT_MS = 30_000;

/** What a payment bought, and for which user. */
interface Purchase {
  userId: string;
  kind: "pack" | "plan";
  energy: number;
  subscription: DodoPayments.Subscription | null;
}

/**
 * Makes the energy of a user match the state in Dodo Payments. A webhook only says which payment or subscription
 * changed. The service then reads the state now, so a webhook that comes two times, late or in the wrong order does
 * no harm. ADR 0008 gives the reasons.
 */
@Injectable()
export class BillingSyncService {
  private readonly logger = new Logger(BillingSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(DODO) private readonly dodo: DodoClient | null,
  ) {}

  /** Handles a webhook with a correct signature. An error gives a 500, and Dodo sends the webhook again. */
  async handle(event: DodoPayments.UnwrapWebhookEvent): Promise<void> {
    const { data } = event;
    if (event.type.startsWith("subscription.") && "subscription_id" in data && data.subscription_id) {
      await this.syncSubscription(data.subscription_id);
    } else if (/^(payment\.succeeded|refund\.succeeded|dispute\..+)$/.test(event.type) && "payment_id" in data && data.payment_id) {
      await this.syncPayment(data.payment_id);
    }
  }

  private async syncPayment(paymentId: string): Promise<void> {
    await this.locked(paymentId, async (tx, dodo) => {
      const payment = await dodo.payments.retrieve(paymentId);
      const known = await tx.billingPayment.findUnique({ where: { dodoPaymentId: paymentId } });
      if (known) {
        await this.correct(tx, dodo, known, payment);
        return;
      }
      // A change of the card is a payment of 0 that buys nothing.
      if (payment.status !== "succeeded" || payment.is_update_payment_method || payment.total_amount <= 0) {
        return;
      }
      const purchase = await this.purchaseOf(dodo, payment);
      if (!purchase || !(await this.userExists(tx, purchase.userId, paymentId))) {
        return;
      }
      await this.credit(tx, payment, purchase);
    });
  }

  /** Saves a new payment and gives its energy. */
  private async credit(tx: Prisma.TransactionClient, payment: DodoPayments.Payment, purchase: Purchase): Promise<void> {
    const { userId, kind, energy, subscription } = purchase;
    const paidAt = new Date(payment.created_at);
    let creditedEnergy = paymentWorth(energy, payment);
    if (kind === "pack") {
      await changePackEnergy(tx, userId, creditedEnergy, "purchase");
    } else if (creditedEnergy > 0 && !(await tx.billingPayment.findFirst({ where: { userId, kind, paidAt: { gt: paidAt } } }))) {
      await setPlanEnergy(tx, userId, energy);
    } else {
      creditedEnergy = 0;
    }
    await tx.billingPayment.create({ data: { dodoPaymentId: payment.payment_id, userId, kind, energy, creditedEnergy, paidAt } });
    if (subscription) {
      await this.saveSubscription(tx, userId, subscription);
    }
  }

  /** Changes the energy of a known payment after a refund or a dispute. */
  private async correct(tx: Prisma.TransactionClient, dodo: DodoClient, known: BillingPayment, payment: DodoPayments.Payment): Promise<void> {
    const { userId, kind, creditedEnergy } = known;
    const worth = paymentWorth(known.energy, payment);
    if (worth === creditedEnergy) {
      return;
    }
    if (kind === "pack") {
      await changePackEnergy(tx, userId, worth - creditedEnergy, worth > creditedEnergy ? "purchase" : "reversal");
    } else {
      // Only a full refund or a dispute ends a plan. The plan does not come back after a won dispute.
      if (worth > 0 || creditedEnergy === 0) {
        return;
      }
      const newer = await tx.billingPayment.findFirst({ where: { userId, kind, paidAt: { gt: known.paidAt } } });
      if (!newer) {
        await setPlanEnergy(tx, userId, 0);
        if (payment.subscription_id) {
          await this.endSubscription(dodo, payment.subscription_id);
        }
      }
    }
    await tx.billingPayment.update({ where: { dodoPaymentId: known.dodoPaymentId }, data: { creditedEnergy: worth } });
    this.logger.warn({ msg: "A refund or a dispute changed the energy", paymentId: known.dodoPaymentId, userId, from: creditedEnergy, to: worth });
  }

  /** Stops the renewals at once. Dodo then sends a subscription webhook, which updates our copy. */
  private async endSubscription(dodo: DodoClient, subscriptionId: string): Promise<void> {
    const { status } = await dodo.subscriptions.retrieve(subscriptionId);
    if (!ENDED.includes(status)) {
      await dodo.subscriptions.update(subscriptionId, { status: "cancelled" });
    }
  }

  private async syncSubscription(subscriptionId: string): Promise<void> {
    await this.locked(subscriptionId, async (tx, dodo) => {
      const subscription = await dodo.subscriptions.retrieve(subscriptionId);
      const userId = subscription.metadata[USER_KEY];
      if (typeof userId === "string" && (await this.userExists(tx, userId, subscriptionId))) {
        await this.saveSubscription(tx, userId, subscription);
      }
    });
  }

  /** Replaces our copy. When the plan ended and the user has no other plan, the plan energy goes away. */
  private async saveSubscription(tx: Prisma.TransactionClient, userId: string, subscription: DodoPayments.Subscription): Promise<void> {
    const copy = {
      userId,
      status: subscription.status,
      nextBillingAt: new Date(subscription.next_billing_date),
      cancelAtPeriodEnd: subscription.cancel_at_next_billing_date,
    };
    const dodoSubscriptionId = subscription.subscription_id;
    await tx.billingSubscription.upsert({ where: { dodoSubscriptionId }, create: { dodoSubscriptionId, ...copy }, update: copy });
    if (ENDED.includes(copy.status) && !(await tx.billingSubscription.findFirst({ where: { userId, status: { notIn: ENDED } } }))) {
      await setPlanEnergy(tx, userId, 0);
    }
  }

  /**
   * The energy comes from the product in Dodo, never from the metadata of the payment. A buyer can set that metadata
   * in the URL of a static payment link. Null means that the payment is not for Wanderer.
   */
  private async purchaseOf(dodo: DodoClient, payment: DodoPayments.Payment): Promise<Purchase | null> {
    const subscription = payment.subscription_id ? await dodo.subscriptions.retrieve(payment.subscription_id) : null;
    const items = subscription ? [subscription] : (payment.product_cart ?? []);
    let energy = 0;
    for (const { product_id, quantity } of items) {
      energy += productEnergy((await dodo.products.retrieve(product_id)).metadata) * quantity;
    }
    const userId = (subscription ?? payment).metadata[USER_KEY];
    if (energy === 0 || typeof userId !== "string") {
      return null;
    }
    return { userId, kind: subscription ? "plan" : "pack", energy, subscription };
  }

  private async userExists(tx: Prisma.TransactionClient, userId: string, source: string): Promise<boolean> {
    const user = isUuid(userId) ? await tx.user.findUnique({ where: { id: userId }, select: { id: true } }) : null;
    if (!user) {
      this.logger.warn({ msg: "A Dodo event names a user that does not exist", source });
    }
    return user !== null;
  }

  /**
   * Runs one sync at a time for each Dodo id. The lock starts before the API reads the state, so an older state
   * never replaces a newer one.
   */
  private async locked(id: string, run: (tx: Prisma.TransactionClient, dodo: DodoClient) => Promise<void>): Promise<void> {
    const { dodo } = this;
    if (!dodo) {
      return;
    }
    await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
        await run(tx, dodo);
      },
      { timeout: SYNC_TIMEOUT_MS },
    );
  }
}
