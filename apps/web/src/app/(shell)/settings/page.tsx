"use client";

import { SettingsView } from "@/features/settings";
import { useRequireLogin } from "@/lib/use-require-login";

/** The account settings page. A visitor goes to /login. */
export default function SettingsPage() {
  const me = useRequireLogin();
  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-13 px-10 pt-8 pb-16 max-[760px]:px-4">
      <h1 className="page-title text-center max-[900px]:text-left">Settings</h1>
      {me && <SettingsView me={me} />}
    </div>
  );
}
