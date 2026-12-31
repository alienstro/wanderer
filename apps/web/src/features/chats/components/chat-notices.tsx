import Link from "next/link";
import type { ReactNode } from "react";

/** A box in the place of the text box, or above it: a short title, one line of help and one action. */
function Notice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
      <div className="flex flex-col">
        <strong className="text-lg">{title}</strong>
        <span className="text-soft">{text}</span>
      </div>
      {children}
    </div>
  );
}

export function NoModelNotice() {
  return (
    <Notice title="You have no model yet." text="A model writes the replies. It takes one minute to add one.">
      <Link href="/settings/models" className="pill pill-accent">
        Add a model
      </Link>
    </Notice>
  );
}

/** The creator deleted or hid the character, so the user can only read the chat. */
export function GoneNotice() {
  return (
    <Notice title="This character is no longer available." text="You can still read this chat.">
      <Link href="/discover" className="pill pill-soft">
        Find another character
      </Link>
    </Notice>
  );
}

/** The page of a chat that did not load. */
export function ChatError({ missing }: { missing: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 px-5 py-32 text-center">
      <h1 className="page-title">{missing ? "Not found" : "The chat did not load"}</h1>
      <p className="m-0 text-soft">{missing ? "This chat does not exist." : "Reload the page to try again."}</p>
      <Link href="/discover" className="pill pill-accent mt-2">
        Go to Discover
      </Link>
    </div>
  );
}
