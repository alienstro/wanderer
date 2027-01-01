"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { MeResponse } from "@wanderer/shared";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { StagePage } from "@/components/ui/stage-page";
import { useMe } from "@/lib/query-provider";
import { HandleForm } from "./handle-form";

/** The handle step after the first login. A user without a session goes to /login, and a user with a handle goes to /discover. */
export function OnboardingView({ portraits }: { portraits: string[] }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me, isPending, isError } = useMe();

  useEffect(() => {
    if (me === null) {
      router.replace("/login");
    } else if (me?.handle) {
      router.replace("/discover");
    }
  }, [me, router]);

  if (isError) {
    return (
      <StagePage title="Your account did not load" subtitle="Wait a moment, then reload the page. If it fails again, try later.">
        <button type="button" className="pill pill-accent self-center" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </StagePage>
    );
  }
  if (isPending || !me || me.handle) {
    return null;
  }

  function done(updated: MeResponse) {
    queryClient.setQueryData(["me"], updated);
    router.replace("/discover");
  }

  return (
    <StagePage title="Pick your handle" subtitle={`Welcome, ${me.name}. Other people see you by this name.`} portraits={portraits}>
      <HandleForm suggested={me.suggestedHandle ?? ""} onDone={done} />
    </StagePage>
  );
}
