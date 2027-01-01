import { describe, expect, it } from "vitest";
import { paymentWorth } from "./payment-worth.js";

const paid = { total_amount: 1000, refund_status: null, refunds: [], disputes: [] };

describe("paymentWorth", () => {
  it("a paid payment is worth all its energy", () => {
    expect(paymentWorth(35_000, paid)).toBe(35_000);
  });

  it("a partial refund takes the same part, and a refund that is not complete takes nothing", () => {
    const refunds = [
      { status: "succeeded", amount: 250 },
      { status: "pending", amount: 500 },
    ];
    expect(paymentWorth(35_000, { ...paid, refund_status: "partial", refunds })).toBe(26_250);
  });

  it("a full refund gives 0", () => {
    expect(paymentWorth(35_000, { ...paid, refund_status: "full" })).toBe(0);
  });

  it.each(["dispute_opened", "dispute_challenged", "dispute_lost", "dispute_accepted", "dispute_expired"])("%s gives 0", (dispute_status) => {
    expect(paymentWorth(35_000, { ...paid, disputes: [{ dispute_status }] })).toBe(0);
  });

  it.each(["dispute_won", "dispute_cancelled"])("%s gives the energy back", (dispute_status) => {
    expect(paymentWorth(35_000, { ...paid, disputes: [{ dispute_status }] })).toBe(35_000);
  });
});
