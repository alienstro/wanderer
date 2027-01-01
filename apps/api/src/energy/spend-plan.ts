import type { EnergyBucket } from "../generated/prisma/client.js";

/** The three balances of a user, in hundredths. Only the pack balance can be below 0. */
export interface Balances {
  daily: number;
  plan: number;
  pack: number;
}

/** The part of one spend that one balance pays. */
export interface SpendPart {
  bucket: EnergyBucket;
  amount: number;
}

/** The paid energy that a spend can use: the plan balance and a pack balance above 0. */
export function paidTotal(balances: Balances): number {
  return balances.plan + Math.max(balances.pack, 0);
}

/**
 * The balances that pay a price, or null when they cannot. The daily balance pays alone when it covers the price and
 * `dailyAllowed` is true. Otherwise the plan balance pays first, then the pack balance. The daily balance never
 * splits with a paid balance, because a daily spend calls the free model and a paid spend calls the paid model.
 * A paid spend of price 0 still needs paid energy above 0, because the paid model costs real money.
 */
export function planSpend(balances: Balances, price: number, dailyAllowed: boolean): SpendPart[] | null {
  if (dailyAllowed && balances.daily >= price) {
    return [{ bucket: "daily", amount: price }];
  }
  const paid = paidTotal(balances);
  if (paid <= 0 || paid < price) {
    return null;
  }
  if (price === 0) {
    return [{ bucket: balances.plan > 0 ? "plan" : "pack", amount: 0 }];
  }
  const fromPlan = Math.min(balances.plan, price);
  const parts: SpendPart[] = [];
  if (fromPlan > 0) {
    parts.push({ bucket: "plan", amount: fromPlan });
  }
  if (price > fromPlan) {
    parts.push({ bucket: "pack", amount: price - fromPlan });
  }
  return parts;
}
