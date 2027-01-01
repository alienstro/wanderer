"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

/** Ends the session and goes to the login page. */
export function useLogOut() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return async () => {
    await apiFetch("/auth/logout", { method: "POST" });
    queryClient.setQueryData(["me"], null);
    router.replace("/login");
  };
}
