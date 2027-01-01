import type { ReactNode } from "react";
import { Lineup } from "./lineup";
import { Logo } from "./logo";

/** A page outside the app shell, such as the login: portraits at the top, then a large title and a narrow column. */
export function StagePage({ title, subtitle, portraits = [], children }: { title: string; subtitle?: string; portraits?: string[]; children?: ReactNode }) {
  return (
    <main className="stage stage-empty min-h-dvh px-5 pb-12">
      <div className="absolute top-4 left-4">
        <Logo />
      </div>
      <Lineup srcs={portraits} />
      <div className={`mx-auto flex w-full max-w-[480px] flex-col gap-5 ${portraits.length > 0 ? "pt-[308px] max-[760px]:pt-[220px]" : "pt-[22vh]"}`}>
        <div className="flex flex-col gap-2.5 text-center">
          <h1 className="page-title text-[clamp(44px,7vw,60px)] leading-[0.95] text-balance">{title}</h1>
          {subtitle && <p className="m-0 text-[17px] text-soft">{subtitle}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}
