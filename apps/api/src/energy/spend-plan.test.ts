import { describe, expect, it } from "vitest";
import { paidTotal, planSpend } from "./spend-plan.js";

describe("planSpend", () => {
  it("takes the daily balance when it covers the price", () => {
    expect(planSpend({ daily: 500, plan: 900, pack: 900 }, 300, true)).toEqual([{ bucket: "daily", amount: 300 }]);
  });

  it("takes the plan then the pack when the daily balance is short", () => {
    expect(planSpend({ daily: 100, plan: 900, pack: 900 }, 300, true)).toEqual([{ bucket: "plan", amount: 300 }]);
    expect(planSpend({ daily: 100, plan: 0, pack: 900 }, 300, true)).toEqual([{ bucket: "pack", amount: 300 }]);
  });

  it("splits across plan and pack", () => {
    expect(planSpend({ daily: 0, plan: 200, pack: 900 }, 300, true)).toEqual([
      { bucket: "plan", amount: 200 },
      { bucket: "pack", amount: 100 },
    ]);
  });

  it("never splits the daily balance with a paid balance", () => {
    expect(planSpend({ daily: 200, plan: 50, pack: 50 }, 300, true)).toBeNull();
  });

  it("uses only paid balances when daily is not allowed", () => {
    expect(planSpend({ daily: 500, plan: 0, pack: 400 }, 300, false)).toEqual([{ bucket: "pack", amount: 300 }]);
    expect(planSpend({ daily: 500, plan: 0, pack: 0 }, 300, false)).toBeNull();
  });

  it("returns null when no balance covers the price", () => {
    expect(planSpend({ daily: 0, plan: 0, pack: 0 }, 1, true)).toBeNull();
  });

  it("counts a pack below 0 as 0", () => {
    expect(planSpend({ daily: 0, plan: 300, pack: -500 }, 300, true)).toEqual([{ bucket: "plan", amount: 300 }]);
    expect(planSpend({ daily: 300, plan: 0, pack: -500 }, 300, true)).toEqual([{ bucket: "daily", amount: 300 }]);
    expect(planSpend({ daily: 0, plan: 100, pack: -500 }, 300, true)).toBeNull();
  });

  it("needs paid energy above 0 for a price of 0 when daily is not allowed", () => {
    expect(planSpend({ daily: 500, plan: 0, pack: 0 }, 0, true)).toEqual([{ bucket: "daily", amount: 0 }]);
    expect(planSpend({ daily: 500, plan: 0, pack: 0 }, 0, false)).toBeNull();
    expect(planSpend({ daily: 0, plan: 0, pack: 10 }, 0, false)).toEqual([{ bucket: "pack", amount: 0 }]);
  });
});

describe("paidTotal", () => {
  it("adds the plan and a pack above 0", () => {
    expect(paidTotal({ daily: 999, plan: 200, pack: 300 })).toBe(500);
    expect(paidTotal({ daily: 999, plan: 200, pack: -300 })).toBe(200);
  });
});
