import { z } from "zod";

/** One item of the shop: an energy pack, or the monthly plan. */
export interface BillingProduct {
  id: string;
  kind: "pack" | "plan";
  name: string;
  /** The price in the smallest unit of the currency, so $4.99 is 499. */
  price: number;
  currency: string;
  /** The energy of one pack, or of one month of the plan. */
  energy: number;
}

/** GET /billing/catalog. The list is empty when the shop is off. */
export interface BillingCatalog {
  products: BillingProduct[];
}

/** POST /billing/checkout. */
export const checkoutRequestSchema = z.object({ productId: z.string().min(1).max(100) });

/** POST /billing/checkout and POST /billing/portal: the Dodo Payments page that the browser opens. */
export interface BillingRedirect {
  url: string;
}

/** GET /billing/me. */
export interface BillingMe {
  /** The plan of the user, or null with no plan. */
  plan: {
    /** True when a renewal failed or the plan is paused. The user can repair it in the portal. */
    onHold: boolean;
    /** True when the plan ends at periodEndsAt. False when it renews at that time. */
    ending: boolean;
    periodEndsAt: string;
  } | null;
  /** True when the user can open the portal for the invoices and the card. */
  hasPortal: boolean;
}
