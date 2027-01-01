"use client";

import type { MessageView } from "@wanderer/shared";
import { useState } from "react";
import { PencilIcon, RefreshIcon, TrashIcon } from "@/components/ui/icons";
import { Markdown } from "@/components/ui/markdown";

export interface MessageItemProps {
  message: Pick<MessageView, "role" | "content">;
  /** The name of the speaker. Only a screen reader reads it. */
  speaker: { name: string };
  /** True for the user's own messages: they get Edit and Delete. */
  editable?: boolean;
  /** True for the last AI reply when no stream runs. */
  canRegenerate?: boolean;
  onSave?: (content: string) => Promise<void>;
  onDelete?: () => Promise<void>;
  onRegenerate?: () => void;
  /** True while the AI reply has no text yet: three moving dots show in place of the text. */
  typing?: boolean;
}

/** The three moving dots of a text that is not there yet. */
export function TypingDots() {
  return (
    <span className="typing" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

/**
 * One message. The words of the character are large text on the page, and their *actions* are smaller and quiet.
 * The message of the user is in a bubble at the right.
 */
export function MessageItem({ message, speaker, editable, canRegenerate, onSave, onDelete, onRegenerate, typing }: MessageItemProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mine = message.role === "user";

  async function save() {
    const content = draft.trim();
    if (!content || !onSave) {
      return;
    }
    try {
      await onSave(content);
      setEditing(false);
      setError(null);
    } catch {
      setError("The edit did not save. Try again.");
    }
  }

  async function remove() {
    try {
      await onDelete?.();
    } catch {
      setError("The message did not delete. Try again.");
    }
  }

  return (
    <article className={`msg flex ${mine ? "justify-end" : ""}`}>
      {/* The edit box takes the full width of the column. */}
      <div
        className={`flex min-w-0 flex-col gap-1 ${editing ? "w-full" : mine ? "max-w-[78%] items-end max-[760px]:max-w-[84%]" : "w-full items-start"}`}
      >
        <span className="sr-only">{speaker.name}</span>
        {editing ? (
          <div className="flex w-full flex-col gap-2">
            <textarea
              aria-label="Edit message"
              className="field w-full text-[17px]"
              rows={3}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <div className="flex gap-2">
              <button type="button" className="pill pill-accent" onClick={save}>
                Save
              </button>
              <button
                type="button"
                className="pill pill-ghost"
                onClick={() => {
                  setEditing(false);
                  setDraft(message.content);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div
            className={`text-pretty [overflow-wrap:anywhere] [&_p+p]:mt-3 ${
              mine
                ? "rounded-[14px_14px_4px_14px] bg-(--color-current) px-[18px] py-3 text-[17px] leading-[1.5] max-[760px]:px-[15px] max-[760px]:py-2.5 max-[760px]:text-base [&_em]:text-soft"
                : "text-[19px] leading-[1.55] max-[760px]:text-lg max-[760px]:leading-[1.5] [&_em]:text-[0.86em] [&_em]:text-muted"
            }`}
          >
            {typing ? (
              // The message list is a live region, so the text below is announced. A second live region here would repeat it.
              <>
                <TypingDots />
                <span className="sr-only">{speaker.name} is typing</span>
              </>
            ) : (
              <Markdown text={message.content} />
            )}
          </div>
        )}
        {!editing && (editable || canRegenerate) && (
          // The negative margin lines the first icon up with the edge of the text.
          <div className={`msg-actions flex gap-0.5 ${mine ? "-mr-2.5" : "-ml-2.5"}`}>
            {editable && (
              <>
                <button type="button" className="msg-action" onClick={() => setEditing(true)}>
                  <PencilIcon />
                  Edit
                </button>
                <button type="button" className="msg-action" onClick={() => setConfirming(true)}>
                  <TrashIcon />
                  Delete
                </button>
              </>
            )}
            {canRegenerate && (
              <button type="button" className="msg-action" onClick={onRegenerate}>
                <RefreshIcon />
                Regenerate
              </button>
            )}
          </div>
        )}
        {confirming && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Delete this message">
            <span>Delete this message?</span>
            <button type="button" className="pill pill-danger" onClick={remove}>
              Yes, delete
            </button>
            <button type="button" className="pill pill-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        )}
        {error && <p role="alert" className="m-0 text-error">{error}</p>}
      </div>
    </article>
  );
}
