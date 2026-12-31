"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ADMIN_PAGES = [
  { href: "/admin", label: "Reports" },
  { href: "/admin/overview", label: "Overview" },
  { href: "/admin/models", label: "Energy and models" },
  { href: "/admin/users", label: "User energy" },
];

/** The links between the admin pages. */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin pages" className="flex flex-wrap gap-x-7 gap-y-1">
      {ADMIN_PAGES.map(({ href, label }) => (
        <Link key={href} href={href} className="flex min-h-11 items-center font-semibold text-muted no-underline hover:text-text aria-[current=page]:text-text aria-[current=page]:shadow-[inset_0_-2px_0_var(--color-accent)]" aria-current={pathname === href ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
