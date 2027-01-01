"use client";

import Link from "next/link";
import { useShopOpen } from "@/features/billing";
import { EnergyMeter, useEnergy } from "@/features/energy";
import { useRequireLogin } from "@/lib/use-require-login";
import { useLogOut } from "./use-log-out";

/** The account page of the phone bar: the energy, the links of the account menu, and Log out. A visitor goes to /login. */
export function YouView() {
  const me = useRequireLogin();
  const { data: energy } = useEnergy();
  const logOut = useLogOut();
  const shopOpen = useShopOpen();
  if (!me) {
    return null;
  }
  const model = me.activeProxy?.name ?? (energy?.model === "free" ? energy.freeModelName : null) ?? "Add a model";
  const links = [
    ...(shopOpen ? [{ href: "/pricing", label: "Get energy" }] : []),
    { href: "/my-characters", label: "My characters" },
    { href: "/settings/models", label: "Model", value: model },
    { href: "/settings", label: "Settings" },
    ...(me.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
    { href: "/terms", label: "Terms of Service" },
    { href: "/privacy", label: "Privacy Policy" },
  ];
  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-6 px-5 pt-6 pb-14">
      <header>
        <h1 className="page-title [overflow-wrap:anywhere]">{me.name}</h1>
        {me.handle && <span className="text-muted">@{me.handle}</span>}
      </header>
      {energy && <EnergyMeter energy={energy} />}
      <ul className="panel m-0 list-none overflow-hidden p-0">
        {links.map(({ href, label, value }: { href: string; label: string; value?: string }) => (
          <li key={href} className="border-b border-line last:border-0">
            <Link href={href} className="flex min-h-14 items-center justify-between gap-4 px-5 font-semibold text-text no-underline hover:bg-hover">
              {label}{" "}
              {value && <span className="truncate font-normal text-muted">{value}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" className="pill self-start bg-transparent px-0 text-error" onClick={() => void logOut()}>
        Log out
      </button>
    </div>
  );
}
