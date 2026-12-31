"use client";

import { useQuery } from "@tanstack/react-query";
import type { CharacterCard as CharacterCardData, MyCharacterCard } from "@wanderer/shared";
import Link from "next/link";
import { useId, useState } from "react";
import { CharacterCard } from "@/features/characters/card/character-card";
import { apiFetch, fileSrc } from "@/lib/api";
import { chatsLabel, likesLabel, statusLabel } from "@/lib/format";
import { TabBar } from "@/components/ui/tab-bar";
import { useRequireLogin } from "@/lib/use-require-login";

/** The card grid of the two lists. */
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-4 gap-y-8 max-[760px]:grid-cols-2 max-[760px]:gap-x-3 max-[760px]:gap-y-6";

/**
 * All characters of the user, drafts and private ones too, newest first. Up to 4 of the portraits stand together on a
 * stage over the name and the counts. The tabs "Created" and "Liked" are under it. An empty stage asks for a first character.
 */
export function MyCharactersView() {
  const me = useRequireLogin();
  const list = useQuery({
    // The key starts with "characters", so a save or a delete loads this list again.
    queryKey: ["characters", "mine", me?.id ?? null],
    queryFn: () => apiFetch<MyCharacterCard[]>("/me/characters"),
    enabled: me !== undefined,
  });
  const liked = useQuery({
    // The key starts with "characters", so a like or an unlike elsewhere loads this list again.
    queryKey: ["characters", "liked", me?.id ?? null],
    queryFn: () => apiFetch<{ items: CharacterCardData[] }>("/me/characters/liked"),
    enabled: me !== undefined,
  });
  const [tab, setTab] = useState<"created" | "liked">("created");
  const id = useId();
  const cards = list.data ?? [];
  const likedCards = liked.data?.items ?? [];
  const isEmpty = list.data?.length === 0;
  const current = isEmpty ? "liked" : tab;
  const lineup = cards.flatMap((card) => (card.avatarUrl ? [fileSrc(card.avatarUrl)] : [])).slice(0, 4);
  const sum = (pick: (card: MyCharacterCard) => number) => cards.reduce((total, card) => total + pick(card), 0);

  return (
    <div className="pb-16">
      <section aria-label="Your profile" className="stage stage-empty flex flex-col items-center px-4 pb-7 text-center">
        {lineup.length > 0 && (
          <div aria-hidden="true" className="stage-lineup">
            {lineup.map((src) => (
              <img key={src} src={src} alt="" />
            ))}
          </div>
        )}
        {isEmpty ? (
          <div className="flex flex-col items-center gap-3 pt-20 pb-14">
            <h1 className="page-title text-[clamp(44px,7vw,76px)]">
              Your stage is empty<span className="sr-only">: My characters</span>
            </h1>
            <p className="m-0 text-lg text-soft">You have no characters yet. Make one, or import a character card.</p>
            <Link href="/create" className="pill pill-accent mt-2.5">
              Create a character
            </Link>
          </div>
        ) : (
          <>
            <h1 className={`page-title text-[clamp(44px,7vw,72px)] ${lineup.length > 0 ? "pt-[336px] max-[760px]:pt-[210px]" : "pt-20"}`}>
              {me?.name}
              <span className="sr-only">: My characters</span>
            </h1>
            {list.data && (
              <p className="m-0 mt-2 text-[17px] text-soft">
                {cards.length === 1 ? "1 character" : `${cards.length} characters`}, {chatsLabel(sum((card) => card.chatCount))}, {likesLabel(sum((card) => card.likeCount))}
              </p>
            )}
          </>
        )}
      </section>

      <div className="flex flex-col gap-7 px-10 pt-2 max-[760px]:px-4">
        {list.isError && <p className="m-0 text-center text-error">Your characters did not load. Reload the page.</p>}
        <TabBar
          label="Your lists"
          idPrefix={id}
          tabs={[
            ...(isEmpty ? [] : [{ id: "created" as const, label: "Created", count: cards.length }]),
            { id: "liked" as const, label: "Liked", count: likedCards.length },
          ]}
          current={current}
          onPick={setTab}
        />

        {!isEmpty && (
          <div role="tabpanel" id={`${id}-created`} aria-labelledby={`${id}-created-tab`} hidden={current !== "created"}>
            {list.data && (
              <div className={GRID}>
                <ul className="contents">
                  {cards.map((card) => (
                    <li key={card.id} className="flex">
                      <CharacterCard card={card} status={statusLabel(card)} />
                    </li>
                  ))}
                </ul>
                <Link
                  href="/create"
                  className="flex aspect-[3/4] flex-col justify-end gap-1.5 self-start rounded-[10px] bg-surface p-6 text-text no-underline hover:bg-surface-2 max-[760px]:p-4"
                >
                  <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-accent">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  <span className="font-display text-[30px] leading-none font-extrabold max-[760px]:text-[24px]">Create a character</span>
                  <span className="text-[15px] text-muted">Write one, or import a character card.</span>
                </Link>
              </div>
            )}
          </div>
        )}

        <div role="tabpanel" id={`${id}-liked`} aria-labelledby={`${id}-liked-tab`} hidden={current !== "liked"}>
          {liked.isError && <p className="m-0 text-center text-error">Your liked characters did not load. Reload the page.</p>}
          {liked.data && likedCards.length === 0 && (
            <p className="m-0 text-center text-soft">You like no characters yet. Use Like on a character page to keep it here.</p>
          )}
          {likedCards.length > 0 && (
            <ul className={`m-0 list-none p-0 ${GRID}`}>
              {likedCards.map((card) => (
                <li key={card.id} className="flex">
                  <CharacterCard card={card} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
