"use client";

import type { CharacterDetail } from "@wanderer/shared";
import { type ReactNode, useId } from "react";
import { InlineMarkdown, Markdown } from "@/components/ui/markdown";
import { ShareButton } from "@/components/ui/share-button";
import { CharacterComments } from "@/features/comments";
import { fileSrc } from "@/lib/api";
import { chatsLabel, likesLabel, nameAndRole } from "@/lib/format";
import { LikeButton } from "./like-button";
import { StartChat } from "./start-chat";
import { YourChats } from "./your-chats";

/** A longer bio does not fit beside the portrait, so the stage shows the preview and "About" shows all of it. */
const STAGE_BIO_MAX = 400;

const SECTION_TITLE = "m-0 text-center font-display text-[34px] leading-none font-extrabold max-[760px]:text-left max-[760px]:text-[30px]";

/** A long name gets smaller letters, so it stays on two or three lines. */
function nameSize(name: string): string {
  if (name.length <= 12) return "text-[92px] max-[760px]:text-[56px]";
  if (name.length <= 26) return "text-[72px] max-[760px]:text-[48px]";
  return "text-[50px] max-[760px]:text-[38px]";
}

function Definition({ detail }: { detail: CharacterDetail }) {
  const id = useId();
  const parts: [string, string][] = [
    ["Personality", detail.definition?.personality ?? ""],
    ["Scenario", detail.definition?.scenario ?? ""],
    ["Example dialogs", detail.definition?.exampleDialogs ?? ""],
  ];
  return (
    <section aria-labelledby={id} className="flex flex-col gap-5">
      <h2 id={id} className={SECTION_TITLE}>
        Definition
      </h2>
      {detail.definition ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-4">
          {parts
            .filter(([, text]) => text)
            .map(([label, text]) => (
              <div key={label} className="panel p-6 max-[760px]:p-5">
                <h3 className="m-0 mb-2 text-[15px] font-semibold text-muted">{label}</h3>
                {/* The definition can have thousands of characters, so a part scrolls and does not push the comments away. */}
                <p tabIndex={0} className="m-0 max-h-[320px] overflow-y-auto text-[17px] whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {text}
                </p>
              </div>
            ))}
        </div>
      ) : (
        <p className="m-0 text-center text-soft max-[760px]:text-left">The creator keeps the definition of this character hidden.</p>
      )}
    </section>
  );
}

/**
 * The character page body: the portrait on the stage with the name and the buttons, the bio at its left, and the start
 * of the opening at its right. The chats of the user, the definition and the comments come under it.
 * `actions` goes in the row of buttons, such as Edit. `aside` goes next to Share, such as Report.
 * `children` goes under the stage, such as the owner panel.
 */
export function CharacterView({
  detail,
  actions,
  aside,
  children,
}: {
  detail: CharacterDetail;
  actions?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const id = useId();
  const src = detail.avatarUrl ? fileSrc(detail.avatarUrl) : null;
  const { name, role } = nameAndRole(detail.title);
  const longBio = detail.bio.length > STAGE_BIO_MAX;
  const counts = [detail.chatCount > 0 && chatsLabel(detail.chatCount), detail.likeCount > 0 && likesLabel(detail.likeCount)].filter(Boolean);

  return (
    <>
      <section aria-label={detail.title} className={`stage stage-center ${src ? "" : "stage-empty"}`}>
        {src && <img src={src} alt="" className="stage-glow" />}
        {src && <img src={src} alt={`Portrait of ${name}`} className="stage-who" />}
        <div className="grid grid-cols-[minmax(0,1fr)_480px_minmax(0,1fr)] items-center gap-8 px-10 pb-10 max-[1000px]:grid-cols-1 max-[1000px]:gap-6 max-[760px]:px-5">
          <div
            className={`order-2 flex flex-col items-center text-center max-[1000px]:order-none max-[760px]:items-stretch max-[760px]:text-left ${src ? "pt-[560px] max-[760px]:pt-[340px]" : "pt-40 max-[760px]:pt-24"}`}
          >
            <h1 className={`m-0 font-display leading-[0.92] font-extrabold text-balance [overflow-wrap:anywhere] ${nameSize(name)}`}>{name}</h1>
            {role && <p className="m-0 mt-2.5 text-lg text-soft">{role}</p>}
            <div className="mt-[22px] flex flex-wrap items-start justify-center gap-2.5 max-[760px]:justify-start">
              <StartChat characterId={detail.id} />
              {!detail.isOwner && <LikeButton characterId={detail.id} likeCount={detail.likeCount} likedByMe={detail.likedByMe} />}
              {actions}
            </div>
          </div>
          <div className="order-1 flex max-w-[360px] flex-col items-start gap-4 max-[1000px]:order-none max-[1000px]:w-full max-[1000px]:max-w-[640px] max-[1000px]:justify-self-center">
            <div className="text-[19px] text-pretty [overflow-wrap:anywhere] max-[760px]:text-lg">
              {longBio ? <p className="m-0">{detail.bioPreview}</p> : <Markdown text={detail.bio} />}
            </div>
            {detail.tags.length > 0 && <p className="m-0 text-soft">{detail.tags.map((tag) => tag.label).join(", ")}</p>}
            <p className="m-0 text-soft">
              Made by <span className="font-semibold text-text">{detail.isOwner ? "you" : `@${detail.creatorHandle}`}</span>
            </p>
            {counts.length > 0 && <p className="m-0 text-soft">{counts.join(", ")}</p>}
            <div className="-ml-[18px] flex flex-wrap">
              <ShareButton title={detail.title} path={`/characters/${detail.id}`} />
              {aside}
            </div>
          </div>
          {detail.openingPreview && (
            <div className="order-3 flex max-w-[380px] flex-col gap-3 justify-self-end max-[1000px]:order-none max-[1000px]:w-full max-[1000px]:max-w-[640px] max-[1000px]:justify-self-center">
              <h2 className="m-0 text-[15px] font-semibold text-soft">How the story opens</h2>
              <p className="stage-line m-0 line-clamp-4 text-[22px] leading-[1.42] font-medium text-pretty max-[760px]:text-[19px] [&_em]:text-[0.78em] [&_em]:font-normal [&_em]:text-soft">
                <InlineMarkdown text={detail.openingPreview} />
              </p>
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-14 px-10 pt-8 pb-16 max-[760px]:gap-10 max-[760px]:px-5 max-[760px]:pt-4">
        {children}
        {longBio && (
          <section aria-labelledby={id} className="flex flex-col gap-5">
            <h2 id={id} className={SECTION_TITLE}>
              About {name}
            </h2>
            <div className="mx-auto w-full max-w-[68ch] text-[17px] text-pretty text-soft [overflow-wrap:anywhere] [&_strong]:text-text">
              <Markdown text={detail.bio} />
            </div>
          </section>
        )}
        <YourChats characterId={detail.id} titleClass={SECTION_TITLE} />
        <Definition detail={detail} />
        <CharacterComments characterId={detail.id} titleClass={SECTION_TITLE} />
      </div>
    </>
  );
}
