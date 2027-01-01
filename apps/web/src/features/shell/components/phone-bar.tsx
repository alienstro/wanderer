"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMe } from "@/lib/query-provider";

/** The bar at the bottom of a phone screen. A visitor gets "Log in" in place of the pages that need an account. */
export function PhoneBar() {
  const pathname = usePathname();
  const { data: me } = useMe();
  // A chat needs the full height of the phone, and it has its own link back.
  if (/^\/chats\/./.test(pathname)) {
    return null;
  }
  const links = me
    ? [
        { href: "/discover", label: "Discover" },
        { href: "/chats", label: "Chats" },
        { href: "/create", label: "Create" },
        { href: "/you", label: "You" },
      ]
    : [
        { href: "/discover", label: "Discover" },
        { href: "/login", label: "Log in" },
      ];
  return (
    <nav aria-label="Main" data-phone-bar className="fixed inset-x-0 bottom-0 z-20 hidden h-16 bg-well max-[760px]:flex">
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined}
          className="flex flex-1 items-center justify-center text-[15px] font-semibold text-soft no-underline aria-[current=page]:text-accent"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
