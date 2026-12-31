"use client";

import type { MeResponse } from "@wanderer/shared";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { useLogOut } from "./use-log-out";

/** The picture of the user at the right of the top bar, and the menu that it opens. */
export function AccountMenu({ me }: { me: MeResponse }) {
  const logOut = useLogOut();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div
      className="relative flex-none"
      onKeyDown={(event) => event.key === "Escape" && close()}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && close()}
    >
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="tap-target block cursor-pointer rounded-full border-0 bg-transparent p-0"
      >
        <Avatar name={me.name} src={me.pictureUrl} size={40} />
      </button>
      {/* The menu stays on the page, so that it can fade out. `hidden` takes it out of the focus order. */}
      <div
        role="menu"
        aria-label="Account"
        hidden={!open}
        className="menu-pop absolute top-12 right-0 z-20 flex w-[220px] origin-top-right flex-col rounded-xl bg-surface p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.6)]"
      >
        <span className="truncate px-3 py-2 text-sm text-subtle">{me.handle ? `@${me.handle}` : me.name}</span>
        <Link role="menuitem" href="/my-characters" className="nav" onClick={close}>
          My characters
        </Link>
        <Link role="menuitem" href="/settings" className="nav" onClick={close}>
          Settings
        </Link>
        {me.role === "admin" && (
          <Link role="menuitem" href="/admin" className="nav" onClick={close}>
            Admin
          </Link>
        )}
        <button type="button" role="menuitem" className="nav" onClick={() => void logOut()}>
          Log out
        </button>
      </div>
    </div>
  );
}
