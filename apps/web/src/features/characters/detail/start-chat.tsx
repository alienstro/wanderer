"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ChatDetail } from "@wanderer/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { keepFirstMessage } from "@/lib/first-message";
import { useMe } from "@/lib/query-provider";
import { useCharacterChats } from "./your-chats";

/** Starts a new chat with the character and opens it. The chat sends `firstMessage`. `error` is true when the start failed. */
export function useStartChat(characterId: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState(false);

  async function start(firstMessage = "") {
    setStarting(true);
    setError(false);
    try {
      const created = await apiFetch<ChatDetail>("/chats", {
        method: "POST",
        body: JSON.stringify({ characterId }),
      });
      void queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (firstMessage) {
        keepFirstMessage(created.chat.id, firstMessage);
      }
      router.push(`/chats/${created.chat.id}`);
    } catch {
      setError(true);
      setStarting(false);
    }
  }

  return { start, starting, error };
}

/**
 * "Continue latest chat" and "Start a new chat". A new chat starts with the first opening.
 * The user picks the opening in the chat, so this page shows no opening text.
 */
export function StartChat({ characterId }: { characterId: string }) {
  const { data: me, isPending } = useMe();
  const latest = useCharacterChats(characterId).data?.items[0];
  const { start, starting, error } = useStartChat(characterId);

  if (isPending) {
    return null;
  }
  return (
    <section aria-label="Start a chat" className="flex flex-col items-center gap-2">
      {me ? (
        <div className="flex flex-wrap justify-center gap-2">
          {latest && (
            <Link href={`/chats/${latest.id}`} className="pill pill-light min-h-[38px]">
              Continue latest chat
            </Link>
          )}
          <button type="button" className={`pill min-h-[38px] ${latest ? "pill-soft" : "pill-light"}`} disabled={starting} onClick={() => void start()}>
            Start a new chat
          </button>
        </div>
      ) : (
        <Link href="/login" className="pill pill-light min-h-[38px]">
          Log in to chat
        </Link>
      )}
      {error && <p className="m-0 text-error">The chat did not start. Try again.</p>}
    </section>
  );
}
