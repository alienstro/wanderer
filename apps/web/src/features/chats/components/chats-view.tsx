"use client";

import Link from "next/link";
import { InlineMarkdown } from "@/components/ui/markdown";
import { Avatar } from "@/components/ui/avatar";
import { fileSrc } from "@/lib/api";
import { useRequireLogin } from "@/lib/use-require-login";
import { useRecentChats } from "../recent-chats-query";

/** "Your chats": the newest chat with each character, with its last line. A visitor goes to /login. */
export function ChatsView() {
  const me = useRequireLogin();
  const chats = useRecentChats();
  const items = chats.data?.items ?? [];
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6 px-8 pt-10 pb-14 max-[760px]:px-5 max-[760px]:pt-6">
      <h1 className="page-title">Your chats</h1>
      {chats.isError && (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-soft">Your chats did not load.</p>
          <button type="button" className="pill pill-soft" onClick={() => void chats.refetch()}>
            Try again
          </button>
        </div>
      )}
      {me && chats.isPending && <p className="m-0 text-muted">Loading your chats…</p>}
      {chats.data && items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <h2 className="m-0 font-display text-[40px] leading-none font-extrabold">Nobody is waiting yet</h2>
          <p className="m-0 text-soft">Answer a character on Discover, and the chat shows here.</p>
          <Link href="/discover" className="pill pill-accent mt-2">
            Go to Discover
          </Link>
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map((chat) => (
          <li key={chat.id}>
            <Link href={`/chats/${chat.id}`} className="-mx-3 flex items-center gap-4 rounded-lg px-3 py-2.5 text-text no-underline hover:bg-hover">
              <Avatar name={chat.title} src={chat.character.avatarUrl ? fileSrc(chat.character.avatarUrl) : null} size={60} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-display text-[26px] leading-[1.15] font-extrabold">{chat.title}</span>
                  <span className="flex-none text-sm text-subtle">
                    {new Date(chat.lastMessageAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </span>
                </span>
                <span className="line-clamp-2 text-soft [&_em]:text-muted">
                  <InlineMarkdown text={chat.lastMessage} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
