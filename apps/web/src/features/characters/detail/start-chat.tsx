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
 * "Continue latest chat" and "Start a new chat", or only "Start chat" when the user has no chat with the character.
 * A new chat starts with the first opening. The user picks a different opening in the chat.
 */
export function StartChat({ characterId }: { characterId: string }) {
  const { data: me, isPending } = useMe();
  const latest = useCharacterChats(characterId).data?.items[0];
  const { start, starting, error } = useStartChat(characterId);

  if (isPending) {
    return null;
  }
  return (
    <section aria-label="Start a chat" className="flex flex-col gap-2 max-[760px]:w-full">
      {me ? (
        <div className="flex flex-wrap justify-center gap-2.5">
          {latest && (
            <Link href={`/chats/${latest.id}`} className="pill pill-accent min-h-12 text-[17px] max-[760px]:flex-1">
              Continue latest chat
            </Link>
          )}
          <button type="button" className={`pill min-h-12 text-[17px] max-[760px]:flex-1 ${latest ? "pill-soft" : "pill-accent"}`} disabled={starting} onClick={() => void start()}>
            {latest ? "Start a new chat" : "Start chat"}
          </button>
        </div>
      ) : (
        <Link href="/login" className="pill pill-accent min-h-12 text-[17px] max-[760px]:flex-1">
          Log in to chat
        </Link>
      )}
      {error && <p role="alert" className="m-0 text-error">The chat did not start. Try again.</p>}
    </section>
  );
}
