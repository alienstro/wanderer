import type { ReactNode } from "react";
import { PhoneBar } from "./phone-bar";
import { TopBar } from "./top-bar";
import { VisitorFooter } from "./visitor-footer";

/**
 * The frame of each app page. A computer has the top bar, and a phone has the bar at the bottom.
 * Both bars are 64 px high (h-16). The chat page uses this height for its own height. A chat on a phone has no bar.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col max-[760px]:has-data-phone-bar:pb-16">
      <TopBar />
      <main className="min-w-0 flex-1">{children}</main>
      <VisitorFooter />
      <PhoneBar />
    </div>
  );
}
