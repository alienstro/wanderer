"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EnergyLink, useEnergy } from "@/features/energy";
import { useMe } from "@/lib/query-provider";
import { Logo } from "@/components/ui/logo";
import { AccountMenu } from "./account-menu";
import { RecentFaces } from "./recent-faces";

const LINKS = [
  { href: "/discover", label: "Discover" },
  { href: "/my-characters", label: "My characters" },
];

/** The bar of the app on a computer: the main links, the faces of the newest chats, the energy, Create and the account. */
export function TopBar() {
  const pathname = usePathname();
  const { data: me, isPending } = useMe();
  const { data: energy } = useEnergy();
  return (
    <header className="sticky top-0 z-20 flex h-16 flex-none items-center gap-7 bg-bg px-10 max-[1000px]:gap-4 max-[1000px]:px-5 max-[760px]:hidden">
      <Logo compact />
      <nav aria-label="Main" className="flex items-center gap-5">
        {LINKS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="flex min-h-11 items-center font-semibold whitespace-nowrap text-subtle no-underline hover:text-text aria-[current=page]:text-text"
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex min-w-0 items-center gap-2.5">
        {me && <RecentFaces />}
        {me && energy && <EnergyLink energy={energy} />}
        {me && (
          <Link href="/create" className="pill pill-soft pill-sm min-h-10">
            Create
          </Link>
        )}
        {me && <AccountMenu me={me} />}
        {!me && !isPending && (
          <Link href="/login" className="pill pill-accent">
            Log in
          </Link>
        )}
      </div>
    </header>
  );
}
