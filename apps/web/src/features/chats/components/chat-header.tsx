import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { BackIcon } from "@/components/ui/icons";
import { ShowPanelButton } from "./chat-panel";

export interface ChatHeaderProps {
  /** The title of the chat. It is the heading of the page. */
  title: string;
  src: string | null;
  panelOpen: boolean;
  onShowPanel: () => void;
}

/**
 * The top of the chat. On a phone, the portrait stands behind it, with a link back to the chats and the name.
 * On a computer, the open panel shows the portrait and the name, so this header is only for a screen reader.
 */
export function ChatHeader({ title, src, panelOpen, onShowPanel }: ChatHeaderProps) {
  return (
    <>
      {src && <img src={src} alt="" className="chat-portrait" />}
      <header
        className={`flex flex-none items-center gap-3 px-10 pt-3 pb-1 max-[760px]:relative max-[760px]:h-[min(25dvh,214px)] max-[760px]:items-start max-[760px]:px-3.5 max-[760px]:pb-0 ${panelOpen ? "min-[761px]:sr-only" : ""}`}
      >
        <Link href="/chats" aria-label="Back to your chats" className="chat-round-btn min-[761px]:hidden">
          <BackIcon />
        </Link>
        <span className="max-[760px]:hidden">
          <Avatar name={title} src={src} size={44} />
        </span>
        <h1 className="m-0 min-w-0 truncate font-display text-[30px] leading-[1.1] font-extrabold max-[760px]:absolute max-[760px]:inset-x-5 max-[760px]:bottom-1 max-[760px]:text-[40px]">{title}</h1>
        {!panelOpen && <ShowPanelButton onClick={onShowPanel} />}
      </header>
    </>
  );
}
