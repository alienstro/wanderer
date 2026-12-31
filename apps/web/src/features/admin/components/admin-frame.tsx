"use client";

import type { ReactNode } from "react";
import { useRequireLogin } from "@/lib/use-require-login";
import { AdminNav } from "./admin-nav";

/** The title, the links and the width of each admin page. A visitor goes to /login, and a normal user sees no links. */
export function AdminFrame({ title, children }: { title: string; children: ReactNode }) {
  const me = useRequireLogin();
  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-10 pt-7 pb-16 max-[760px]:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-3">
        <h1 className="page-title text-[54px] leading-[0.95] max-[760px]:text-[44px]">
          Admin<span className="sr-only">: {title}</span>
        </h1>
        {me?.role === "admin" && <AdminNav />}
      </div>
      {me && children}
    </div>
  );
}
