import type { Metadata } from "next";
import Link from "next/link";
import { StagePage } from "@/components/ui/stage-page";

export const metadata: Metadata = { title: "Not found · Wanderer" };

export default function NotFound() {
  return (
    <StagePage title="No one is here" subtitle="This page does not exist.">
      <Link href="/discover" className="pill pill-accent self-center">
        Go to Discover
      </Link>
    </StagePage>
  );
}
