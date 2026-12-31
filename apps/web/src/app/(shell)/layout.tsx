import type { ReactNode } from "react";
import { AppShell } from "@/features/shell";
import { HandleRedirect } from "@/features/auth";

export default function ShellLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <HandleRedirect />
      {children}
    </AppShell>
  );
}
