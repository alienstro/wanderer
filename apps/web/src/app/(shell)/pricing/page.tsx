import type { Metadata } from "next";
import { PricingView } from "@/features/billing";

export const metadata: Metadata = { title: "Get more energy · Wanderer" };

/** The price page. Dodo Payments sends the buyer back here with the result in `status`. */
export default async function PricingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { status } = await searchParams;
  return <PricingView status={typeof status === "string" ? status : null} />;
}
