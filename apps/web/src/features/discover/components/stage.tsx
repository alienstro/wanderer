"use client";

import { type CharacterCard, MESSAGE_MAX } from "@wanderer/shared";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { InlineMarkdown } from "@/components/ui/markdown";
import { useStartChat } from "@/features/characters";
import { fileSrc } from "@/lib/api";
import { nameAndRole } from "@/lib/format";
import { useMe } from "@/lib/query-provider";

const CAST = 8;

/** The reply box of the stage. Send starts a chat, and the chat sends the text. A visitor goes to the login page. */
function ReplyBox({ card, name }: { card: CharacterCard; name: string }) {
  const { data: me } = useMe();
  const { start, starting, error } = useStartChat(card.id);
  const [text, setText] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    void start(text.trim());
  }

  if (!me) {
    return (
      <Link href="/login" className="pill pill-accent self-start">
        Log in to chat
      </Link>
    );
  }
  return (
    <>
      <form
        onSubmit={submit}
        className="flex max-w-[560px] items-center gap-2 rounded-xl bg-[rgb(10_15_15/0.72)] py-[7px] pr-[7px] pl-5 shadow-[inset_0_0_0_1px_rgb(226_238_232/0.16)] focus-within:shadow-[inset_0_0_0_2px_var(--color-focus)]"
      >
        <input
          type="text"
          aria-label={`Reply to ${name}`}
          placeholder={`Reply to ${name}`}
          value={text}
          maxLength={MESSAGE_MAX}
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
          className="h-11 min-w-0 flex-1 border-0 bg-transparent text-[17px] text-text [outline:none]"
        />
        <button type="submit" className="pill pill-accent" disabled={starting}>
          {starting ? "Starting…" : text.trim() ? "Send" : "Start chat"}
        </button>
      </form>
      {error && (
        <p role="alert" className="m-0 text-error">
          The chat did not start. Try again.
        </p>
      )}
    </>
  );
}

/**
 * The top of Discover: one character says their opening line, and the user can answer at once. The faces under it pick
 * who is on the stage. Only characters with a picture come here, if there is one. Nothing shows for an empty list.
 */
export function Stage({ items }: { items: CharacterCard[] }) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const withPicture = items.filter((item) => item.avatarUrl);
  const cast = (withPicture.length > 0 ? withPicture : items).slice(0, CAST);
  const current = cast.find((item) => item.id === pickedId) ?? cast[0];
  if (!current) {
    return null;
  }
  const { name, role } = nameAndRole(current.title);
  const chatName = current.chatName || name;
  const src = current.avatarUrl && fileSrc(current.avatarUrl);

  return (
    <section aria-label="On stage" className="stage">
      {src && <img src={src} alt="" className="stage-glow" />}
      {src && <img key={current.id} src={src} alt="" className="stage-who" />}
      <div className="flex min-h-[648px] flex-col gap-7 px-10 pt-11 pb-8 max-[760px]:min-h-[660px] max-[760px]:px-5 max-[760px]:pt-[280px] max-[760px]:pb-5">
        <div className="flex max-w-[620px] flex-1 flex-col justify-center gap-5 max-[1000px]:max-w-[480px] max-[760px]:justify-end max-[760px]:gap-4">
          <div>
            <h2 className="m-0 font-display text-[76px] leading-[0.92] font-extrabold [overflow-wrap:anywhere] max-[760px]:text-[52px]">{name}</h2>
            {role && <p className="m-0 mt-2 text-[17px] text-soft">{role}</p>}
          </div>
          <p
            key={current.id}
            className="stage-line m-0 line-clamp-6 text-[25px] leading-[1.36] font-medium text-pretty max-[760px]:line-clamp-5 max-[760px]:text-[19px] [&_em]:text-[0.72em] [&_em]:font-normal [&_em]:text-soft"
          >
            <InlineMarkdown text={current.openingPreview || current.bioPreview} />
          </p>
          <div className="flex flex-col gap-2.5">
            <ReplyBox key={current.id} card={current} name={chatName} />
            <Link href={`/characters/${current.id}`} className="flex min-h-8 items-center self-start text-[15px] text-soft underline-offset-4">
              Read about {chatName}
            </Link>
          </div>
        </div>
        {cast.length > 1 && (
          <div role="group" aria-label="Choose who is on stage" className="flex gap-2.5 overflow-x-auto p-1 [scrollbar-width:none]">
            {cast.map((item) => {
              const on = item.id === current.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.title}
                  aria-pressed={on}
                  onClick={() => setPickedId(item.id)}
                  className={`h-[88px] w-[72px] flex-none cursor-pointer overflow-hidden rounded-lg border-0 bg-surface-2 p-0 font-display text-3xl font-extrabold text-soft transition-opacity hover:opacity-100 max-[760px]:h-[68px] max-[760px]:w-14 ${on ? "shadow-[0_0_0_3px_var(--color-accent)]" : "opacity-70"}`}
                >
                  {item.avatarUrl ? <img src={fileSrc(item.avatarUrl)} alt="" className="block size-full object-cover object-[50%_8%]" /> : item.title.charAt(0).toUpperCase()}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
