import Link from "next/link";
import { Logo } from "./logo";

/** The bar of the pages that a visitor sees outside the app shell: the landing page and the legal pages. */
export function PublicHeader() {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 bg-bg px-10 max-[760px]:px-3">
      <Logo compact />
      <nav aria-label="Main" className="flex items-center gap-5">
        {/* A narrow phone has no space for both links. The landing page has "Browse characters" too. */}
        <Link href="/discover" className="flex min-h-11 items-center font-semibold text-soft no-underline hover:text-text max-[420px]:hidden">
          Discover
        </Link>
        <Link href="/login" className="pill pill-accent">
          Log in
        </Link>
      </nav>
    </header>
  );
}
