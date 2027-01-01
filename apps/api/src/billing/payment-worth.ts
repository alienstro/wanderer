import type DodoPayments from "dodopayments";

type PaidState = Pick<DodoPayments.Payment, "total_amount" | "refund_status"> & {
  refunds: Array<{ status: string; amount?: number | null }>;
  disputes: Array<{ dispute_status: string }>;
};

/** The dispute states that leave the money with the seller. In each other state, the bank holds or keeps the money. */
const KEPT = new Set(["dispute_won", "dispute_cancelled"]);

/**
 * The part of the bought energy that the payment is worth now. A dispute or a full refund gives 0. A partial refund
 * takes the same part of the energy.
 */
export function paymentWorth(energy: number, payment: PaidState): number {
  if (payment.refund_status === "full" || payment.disputes.some((dispute) => !KEPT.has(dispute.dispute_status))) {
    return 0;
  }
  const refunded = payment.refunds
    .filter((refund) => refund.status === "succeeded")
    .reduce((sum, refund) => sum + (refund.amount ?? payment.total_amount), 0);
  return Math.max(Math.floor(energy * (1 - refunded / payment.total_amount)), 0);
}
