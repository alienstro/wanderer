"use client";

import Link from "next/link";
import { useMe } from "@/lib/query-provider";

/** The 18+ note and the legal links under a page. Only a visitor sees them, because a user agreed to them at login. */
export function VisitorFooter() {
  const { data: me, isPending } = useMe();
  if (me || isPending) {
    return null;
  }
  return (
    <footer className="px-10 py-6 text-sm text-subtle max-[760px]:px-5">
      18+ only. Every character is an AI.{" "}
      <Link href="/terms" className="text-soft">
        Terms
      </Link>{" "}
      and{" "}
      <Link href="/privacy" className="text-soft">
        Privacy
      </Link>
    </footer>
  );
}
