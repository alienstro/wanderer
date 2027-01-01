"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ChatListResponse, ChatSummary } from "@wanderer/shared";
import Link from "next/link";
import { useState } from "react";
import { InlineMarkdown } from "@/components/ui/markdown";
import { Modal } from "@/components/ui/modal";
import { apiFetch } from "@/lib/api";
import { messagesLabel } from "@/lib/format";
import { useMe } from "@/lib/query-provider";

function ChatRow({ chat, onDeleted }: { chat: ChatSummary; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(false);

  async function remove() {
    try {
      await apiFetch(`/chats/${chat.id}`, { method: "DELETE" });
      onDeleted();
    } catch {
      setError(true);
    }
  }

  return (
    <li className="flex flex-col gap-2 border-b border-line px-5 py-3.5 last:border-b-0 max-[760px]:px-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-[1_1_280px] flex-col">
          <span className="truncate [&_em]:text-muted">
            <InlineMarkdown text={chat.lastMessage} />
          </span>
          <span className="text-sm text-muted">
            {new Date(chat.lastMessageAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })} ·{" "}
            {messagesLabel(chat.messageCount)}
          </span>
        </div>
        <div className="flex gap-2">
          <Link href={`/chats/${chat.id}`} className="pill pill-soft">
            Open
          </Link>
          <button type="button" className="pill pill-ghost text-on-danger" onClick={() => setConfirming(true)}>
            Delete
          </button>
        </div>
      </div>
      {confirming && (
        <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Delete this chat">
          <span>Delete this chat? You cannot undo this.</span>
          <button type="button" className="pill pill-danger" onClick={remove}>
            Yes, delete
          </button>
          <button type="button" className="pill pill-ghost" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      )}
      {error && <p role="alert" className="m-0 text-error">The chat did not delete. Try again.</p>}
    </li>
  );
}

/** The chats of the signed-in user with this character, newest first. A visitor gets no list. */
export function useCharacterChats(characterId: string) {
  const { data: me } = useMe();
  return useQuery({
    // The key starts with "chats", so a new chat or a delete loads this list again.
    queryKey: ["chats", "character", characterId],
    queryFn: () => apiFetch<ChatListResponse>(`/chats?characterId=${characterId}`),
    enabled: Boolean(me),
  });
}

/** The page shows this number of chats. The other chats open in a dialog, so a long list does not push the page down. */
const PREVIEW_COUNT = 3;

/** All the chats of the user with this character, in a list that scrolls inside the dialog. */
function AllChatsDialog({ items, onDeleted, onClose }: { items: ChatSummary[]; onDeleted: () => void; onClose: () => void }) {
  return (
    <Modal title="Your chats" closeButton onClose={onClose} className="w-[min(640px,calc(100vw-32px))] max-h-[80dvh]">
      <ul className="m-0 flex min-h-0 list-none flex-col overflow-y-auto p-0">
        {items.map((chat) => (
          <ChatRow key={chat.id} chat={chat} onDeleted={onDeleted} />
        ))}
      </ul>
    </Modal>
  );
}

/** The chats of this user with this character. It shows nothing for a visitor or when there are no chats. */
export function YourChats({ characterId, titleClass }: { characterId: string; titleClass?: string }) {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const list = useCharacterChats(characterId);
  const [showAll, setShowAll] = useState(false);
  const items = list.data?.items ?? [];
  if (!me || items.length === 0) {
    return null;
  }
  const onDeleted = () => void queryClient.invalidateQueries({ queryKey: ["chats"] });
  return (
    <section aria-labelledby="your-chats-h" className="flex flex-col gap-5">
      <h2 id="your-chats-h" className={titleClass}>
        Your chats
      </h2>
      <ul className="panel m-0 flex list-none flex-col p-0">
        {items.slice(0, PREVIEW_COUNT).map((chat) => (
          <ChatRow key={chat.id} chat={chat} onDeleted={onDeleted} />
        ))}
      </ul>
      {items.length > PREVIEW_COUNT && (
        <button type="button" className="pill pill-ghost self-center" onClick={() => setShowAll(true)}>
          Show all {items.length} chats
        </button>
      )}
      {showAll && <AllChatsDialog items={items} onDeleted={onDeleted} onClose={() => setShowAll(false)} />}
    </section>
  );
}
