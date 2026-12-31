"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";

/** The text box grows with the text up to this height, then it scrolls. About 5 lines. */
const BOX_MAX_HEIGHT = 140;

export interface ComposerProps {
  /** The name of the character, for the fiction notice under the text box. */
  characterName: string;
  /** The hint in the empty text box. */
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  /** True when the user cannot send now, for example with no active proxy. */
  disabled: boolean;
  /** True while a reply streams. Send changes to Stop. */
  streaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  /** A control on the left of the text box, such as the "Reply choices" switch. */
  leading?: ReactNode;
  /** Icon buttons on the right of the text box, before Send, such as "Generate scene". */
  toolbar?: ReactNode;
}

/**
 * The message bar of the chat: one compact row with the leading control, the text box, the tools and Send.
 * Enter sends, and Shift+Enter makes a new line. The text box starts with one line and grows with the text.
 */
export function Composer({ characterName, placeholder = "Write a message", value, onChange, disabled, streaming, onSend, onStop, leading, toolbar }: ComposerProps) {
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const text = value.trim();
  const canSend = !disabled && !streaming && text.length > 0;

  // The height follows the text, so a sent message gives the box its one line back.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (box) {
      box.style.height = "auto";
      box.style.height = `${Math.min(box.scrollHeight, BOX_MAX_HEIGHT)}px`;
    }
  }, [value]);

  function send() {
    if (canSend) {
      onSend(text);
    }
  }

  return (
    <div className="flex flex-col gap-3 max-[760px]:gap-2">
      <div className="flex items-end gap-1 rounded-xl bg-well p-[7px] shadow-[inset_0_0_0_1px_rgb(226_238_232/0.16)] focus-within:shadow-[inset_0_0_0_2px_var(--color-focus)] max-[760px]:gap-0.5 max-[760px]:p-1.5">
        {leading && <div className="flex flex-none items-center">{leading}</div>}
        <textarea
          ref={boxRef}
          aria-label="Message"
          className="min-h-11 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-2.5 text-[17px] leading-[1.4] [outline:none] placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap"
          rows={1}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
        />
        <div className="flex flex-none items-center gap-1 max-[760px]:gap-0.5">
          {toolbar}
          {streaming ? (
            <button type="button" className="pill pill-soft" onClick={onStop}>
              Stop
            </button>
          ) : (
            <button type="button" className="pill pill-accent max-[760px]:px-4" disabled={!canSend} onClick={send}>
              Send
            </button>
          )}
        </div>
      </div>
      <p className="m-0 text-center text-[13px] leading-[1.35] text-balance text-subtle">
        {characterName} is an AI character, not a real person. Treat everything they say as fiction.
      </p>
    </div>
  );
}
