import { BadRequestException, Body, Controller, Get, Headers, HttpCode, Inject, NotFoundException, Post, type RawBodyRequest, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { type BillingCatalog, type BillingMe, type BillingRedirect, checkoutRequestSchema } from "@wanderer/shared";
import type DodoPayments from "dodopayments";
import type { Request } from "express";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { SessionGuard } from "../auth/session.guard.js";
import type { User } from "../generated/prisma/client.js";
import { SkipOriginCheck } from "../security/origin.guard.js";
import { perUserLimit, UserThrottlerGuard } from "../security/user-throttler.guard.js";
import { BillingSyncService } from "./billing-sync.service.js";
import { BillingService } from "./billing.service.js";
import { DODO, type DodoClient } from "./dodo.js";

@Controller("billing")
export class BillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly sync: BillingSyncService,
    @Inject(DODO) private readonly dodo: DodoClient | null,
  ) {}

  @Get("catalog")
  catalog(): Promise<BillingCatalog> {
    return this.billing.catalog();
  }

  @Get("me")
  @UseGuards(SessionGuard)
  me(@CurrentUser() user: User): Promise<BillingMe> {
    return this.billing.me(user.id);
  }

  @Post("checkout")
  @HttpCode(200)
  @UseGuards(SessionGuard, UserThrottlerGuard)
  @Throttle(perUserLimit(10))
  checkout(@CurrentUser() user: User, @Body() body: unknown): Promise<BillingRedirect> {
    const parsed = checkoutRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ error: "invalid_request" });
    }
    return this.billing.checkout(user, parsed.data.productId);
  }

  @Post("portal")
  @HttpCode(200)
  @UseGuards(SessionGuard, UserThrottlerGuard)
  @Throttle(perUserLimit(10))
  portal(@CurrentUser() user: User): Promise<BillingRedirect> {
    return this.billing.portal(user.id);
  }

  /** Dodo Payments calls this route. The signature takes the place of the session and the origin check. */
  @Post("webhooks/dodo")
  @HttpCode(200)
  @SkipOriginCheck()
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers() headers: Record<string, string>): Promise<{ received: true }> {
    if (!this.dodo) {
      throw new NotFoundException({ error: "not_found" });
    }
    let event: DodoPayments.UnwrapWebhookEvent;
    try {
      event = this.dodo.webhooks.unwrap(req.rawBody?.toString("utf8") ?? "", { headers });
    } catch {
      throw new UnauthorizedException({ error: "invalid_signature" });
    }
    await this.sync.handle(event);
    return { received: true };
  }
}
