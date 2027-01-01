"use client";

import type { BillingMe } from "@wanderer/shared";
import Link from "next/link";
import { RowSection } from "@/components/ui/row-section";
import { useBillingMe, useOpenBilling, useShopOpen } from "../use-billing";

const dateFormat = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" });

function planText(plan: BillingMe["plan"]): string {
  if (!plan) {
    return "You have no monthly plan.";
  }
  if (plan.onHold) {
    return "Your plan is on hold. Open your billing page to check your payment.";
  }
  const date = dateFormat.format(new Date(plan.periodEndsAt));
  return plan.ending ? `Your plan ends on ${date}.` : `Your plan renews on ${date}.`;
}

/** The billing part of Settings: the plan, a link to the shop, and the billing page of Dodo Payments. */
export function PlanSection() {
  const { data } = useBillingMe();
  const shopOpen = useShopOpen();
  const { open, busy, error } = useOpenBilling();
  if (!data || (!shopOpen && !data.plan && !data.hasPortal)) {
    return null;
  }
  return (
    <RowSection title="Billing" hint="Dodo Payments keeps your card and your receipts.">
      <p className="m-0">{planText(data.plan)}</p>
      <div className="flex flex-wrap gap-2.5">
        {shopOpen && (
          <Link href="/pricing" className="pill pill-soft">
            Get energy
          </Link>
        )}
        {data.hasPortal && (
          <button type="button" className="pill pill-soft" disabled={busy} onClick={() => void open("/billing/portal")}>
            Manage billing
          </button>
        )}
      </div>
      {error && <p role="alert" className="m-0 text-error">{error}</p>}
    </RowSection>
  );
}
