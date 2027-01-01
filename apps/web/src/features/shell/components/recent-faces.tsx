"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRecentChats } from "@/features/chats";
import { fileSrc } from "@/lib/api";
import { Avatar } from "@/components/ui/avatar";

const FACE_COUNT = 5;

/** The faces of the newest chats, one for each character, and a link to all chats. A user with no chats sees nothing. */
export function RecentFaces() {
  const pathname = usePathname();
  const chats = useRecentChats();
  const items = chats.data?.items.slice(0, FACE_COUNT) ?? [];
  if (items.length === 0) {
    return null;
  }
  return (
    <nav aria-label="Your chats" className="flex items-center gap-2.5">
      <Link href="/chats" className="flex min-h-11 items-center text-[15px] whitespace-nowrap text-subtle no-underline hover:text-text">
        Your chats
      </Link>
      <ul className="m-0 flex list-none items-center gap-2.5 p-0 max-[1000px]:hidden">
        {items.map((chat) => {
          const href = `/chats/${chat.id}`;
          return (
            <li key={chat.id}>
              <Link
                href={href}
                aria-label={`Chat with ${chat.title}`}
                title={chat.title}
                aria-current={pathname === href ? "page" : undefined}
                className="tap-target block rounded-full aria-[current=page]:shadow-[0_0_0_2px_var(--color-bg),0_0_0_4px_var(--color-accent)]"
              >
                <Avatar name={chat.title} src={chat.character.avatarUrl ? fileSrc(chat.character.avatarUrl) : null} size={40} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
