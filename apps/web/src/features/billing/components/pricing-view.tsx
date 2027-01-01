"use client";

import type { BillingProduct } from "@wanderer/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EnergyMeter, useEnergy, useRefreshEnergy } from "@/features/energy";
import { useMe } from "@/lib/query-provider";
import { useBillingMe, useCatalog, useOpenBilling } from "../use-billing";

/** The webhook usually adds the energy in a few seconds. The page loads the balance at each of these times. */
const REFRESH_AT_MS = [0, 3_000, 6_000, 12_000, 25_000, 60_000];

function priceText({ price, currency }: BillingProduct): string {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(price / 100);
}

/** The result that Dodo Payments puts in the return URL. It is only a message. The webhook gives the energy. */
function ResultNotice({ status }: { status: string }) {
  if (status === "succeeded" || status === "active") {
    return <p role="status" className="panel m-0 p-5">Thank you. Your payment is complete, and your energy arrives in a few seconds.</p>;
  }
  if (status === "failed" || status === "cancelled" || status === "expired") {
    return <p role="alert" className="panel m-0 p-5 text-error">The payment did not complete. You can try again.</p>;
  }
  return <p role="status" className="panel m-0 p-5">Your bank still checks the payment. Your energy arrives when the payment is complete.</p>;
}

function ProductCard({ product, action }: { product: BillingProduct; action: React.ReactNode }) {
  const isPlan = product.kind === "plan";
  return (
    <li className="panel flex flex-col items-start gap-4 p-6">
      <h3 className="m-0 text-[19px] font-semibold">{product.name}</h3>
      <p className="m-0">
        <span className="font-display text-[44px] leading-none font-extrabold">{priceText(product)}</span>
        {isPlan && <span className="text-muted"> each month</span>}
      </p>
      <p className="m-0 flex-1 text-soft">
        <strong className="text-text">{product.energy.toLocaleString("en")} energy</strong>
        {isPlan ? " each month. Energy that you do not use ends at the next renewal. Cancel at any time." : ". One payment. It never expires."}
      </p>
      {action}
    </li>
  );
}

/** The public price page: the plan and the packs. `status` is the payment result after the user comes back. */
export function PricingView({ status }: { status: string | null }) {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: energy } = useEnergy();
  const catalog = useCatalog();
  const billing = useBillingMe();
  const refreshEnergy = useRefreshEnergy();
  const { open, busy, error } = useOpenBilling();
  const [result] = useState(status);

  useEffect(() => {
    if (!result) {
      return;
    }
    // Dodo Payments puts the email of the buyer in the return URL, so the page removes the query.
    router.replace("/pricing");
    const timers = REFRESH_AT_MS.map((delay) => setTimeout(refreshEnergy, delay));
    return () => timers.forEach(clearTimeout);
    // The refresh runs one time for each visit. refreshEnergy is a new function at each render.
  }, [result]);

  function buyButton(product: BillingProduct) {
    if (!me) {
      return <Link href="/login" className="pill pill-accent">Log in to buy</Link>;
    }
    if (product.kind === "plan" && billing.data?.plan) {
      return <Link href="/settings" className="pill pill-soft">Manage your plan</Link>;
    }
    const label = product.kind === "plan" ? "Start the plan" : "Buy";
    return (
      <button
        type="button"
        className={`pill ${product.kind === "plan" ? "pill-accent" : "pill-soft"}`}
        disabled={busy}
        aria-label={`${label} ${product.name}`}
        onClick={() => void open("/billing/checkout", { productId: product.id })}
      >
        {label}
      </button>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-10 px-10 pt-8 pb-16 max-[760px]:px-4">
      <header className="flex flex-col gap-2.5">
        <h1 className="page-title">Get more energy</h1>
        <p className="m-0 max-w-[60ch] text-[17px] text-soft">
          Each reply and each scene image uses energy. You get free energy each day. When it ends, Wanderer uses the energy
          that you bought, so your story continues.
        </p>
      </header>
      {result && <ResultNotice status={result} />}
      {energy && (
        <div className="w-full max-w-[420px]">
          <EnergyMeter energy={energy} />
        </div>
      )}
      {error && <p role="alert" className="m-0 text-error">{error}</p>}
      {catalog.isPending && <p className="m-0 text-muted">Loading the prices…</p>}
      {catalog.isError && <p className="m-0 text-error">The prices did not load. Reload the page.</p>}
      {catalog.data?.products.length === 0 && <p className="panel m-0 p-6">Energy is not for sale now. Your free energy refills each day.</p>}
      {catalog.data && catalog.data.products.length > 0 && (
        <>
          <ul aria-label="Energy prices" className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4 p-0">
            {catalog.data.products.map((product) => (
              <ProductCard key={product.id} product={product} action={buyButton(product)} />
            ))}
          </ul>
          <p className="m-0 max-w-[70ch] text-[15px] text-muted">
            Your country can add a tax at the checkout. Dodo Payments sells the energy and handles the payment, the tax and the
            receipt. You can ask for a refund within 14
            days for energy that you did not use. Read the <Link href="/terms#payments">Terms</Link>.
          </p>
        </>
      )}
    </div>
  );
}
