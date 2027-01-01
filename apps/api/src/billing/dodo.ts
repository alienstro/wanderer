import type { LoggerService } from "@nestjs/common";
import DodoPayments from "dodopayments";
import type { Env } from "../config/env.js";

/** The Nest injection token for the Dodo Payments client. The value is null when the shop is off. */
export const DODO = Symbol("DODO");

/** The part of the SDK that billing uses. A test gives a fake with the same shape. */
export type DodoClient = Pick<
  DodoPayments,
  "checkoutSessions" | "customers" | "payments" | "products" | "subscriptions" | "webhooks"
>;

/** The metadata key of a Dodo product: the energy that one unit gives, such as 350. Other products are not ours. */
export const ENERGY_KEY = "wanderer_energy";
/** The metadata key of a checkout: the user who gets the energy. */
export const USER_KEY = "wanderer_user_id";

/** Makes the client. Both keys must be there, because a sale with no webhook takes money and gives no energy. */
export function createDodoClient(env: Env, logger: LoggerService): DodoClient | null {
  if (!env.DODO_PAYMENTS_API_KEY || !env.DODO_PAYMENTS_WEBHOOK_KEY) {
    logger.log("The shop is off, because a Dodo Payments key is missing.");
    return null;
  }
  return new DodoPayments({
    bearerToken: env.DODO_PAYMENTS_API_KEY,
    webhookKey: env.DODO_PAYMENTS_WEBHOOK_KEY,
    environment: env.DODO_PAYMENTS_ENVIRONMENT,
    // Two calls of this length must fit in the transaction of BillingSyncService.
    timeout: 8_000,
    maxRetries: 0,
  });
}

/** The energy of one unit of a product, in hundredths. 0 means that Wanderer does not sell this product. */
export function productEnergy(metadata: Record<string, unknown>): number {
  const energy = Number(metadata[ENERGY_KEY] ?? 0);
  return Number.isInteger(energy) && energy > 0 ? energy * 100 : 0;
}
