"use client";

import { useQuery } from "@tanstack/react-query";
import type { BillingCatalog, BillingMe, BillingRedirect } from "@wanderer/shared";
import { useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { useMe } from "@/lib/query-provider";

/** The energy packs and the plan. The list is empty when the shop is off. */
export function useCatalog() {
  return useQuery({ queryKey: ["billing", "catalog"], queryFn: () => apiFetch<BillingCatalog>("/billing/catalog") });
}

/** True when the app sells energy. Each link to the shop shows only then. */
export function useShopOpen(): boolean {
  return Boolean(useCatalog().data?.products.length);
}

/** The plan of the signed-in user. */
export function useBillingMe() {
  const { data: me } = useMe();
  return useQuery({
    queryKey: ["billing", "me", me?.id ?? null],
    queryFn: () => apiFetch<BillingMe>("/billing/me"),
    enabled: Boolean(me),
  });
}

function errorText(error: unknown): string {
  return error instanceof ApiError && error.code === "plan_exists"
    ? "You already have the plan. Open Settings to manage it."
    : "The payment page did not open. Try again.";
}

/** Opens a page of Dodo Payments in this tab: a checkout or the customer portal. */
export function useOpenBilling() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open(path: "/billing/checkout" | "/billing/portal", body: object = {}) {
    setBusy(true);
    setError(null);
    try {
      const { url } = await apiFetch<BillingRedirect>(path, { method: "POST", body: JSON.stringify(body) });
      window.location.assign(url);
    } catch (reason) {
      setError(errorText(reason));
      setBusy(false);
    }
  }

  return { open, busy, error };
}
