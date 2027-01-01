"use client";

import { useQuery } from "@tanstack/react-query";
import type { CharacterDetail, ChatMemory, SceneView } from "@wanderer/shared";
import Link from "next/link";
import { useId, useState } from "react";
import { characterQueryKey } from "@/features/characters";
import { MemoryButton } from "@/features/chats/memory/memory-panel";
import { apiFetch, fileSrc } from "@/lib/api";
import { nameAndRole } from "@/lib/format";
import { useMe } from "@/lib/query-provider";
import { BackIcon } from "@/components/ui/icons";
import { Markdown } from "@/components/ui/markdown";

type TabId = "profile" | "memory" | "scenes";

const TABS: { id: TabId; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "memory", label: "Memory" },
  { id: "scenes", label: "Scenes" },
];

export interface ChatPanelProps {
  chatId: string;
  characterId: string;
  /** The persona that the user plays in this chat, or null. */
  personaName: string | null;
  memory: ChatMemory;
  scenes: SceneView[];
  onMemorySaved: (memory: ChatMemory) => void;
}

/**
 * The character panel at the right of the chat: the portrait, the name and the role, then the tabs Profile, Memory and
 * Scenes. It loads the character with the key of the character page, so both pages share one copy.
 */
export function ChatPanel({ chatId, characterId, personaName, memory, scenes, onMemorySaved }: ChatPanelProps) {
  const id = useId();
  const { data: me } = useMe();
  const [tab, setTab] = useState<TabId>("profile");
  const query = useQuery({
    queryKey: characterQueryKey(characterId, me?.id ?? null),
    queryFn: () => apiFetch<CharacterDetail>(`/characters/${encodeURIComponent(characterId)}`),
    enabled: me !== undefined,
  });
  const character = query.data;
  const image = character?.avatarUrl ? fileSrc(character.avatarUrl) : null;
  const { name, role } = nameAndRole(character?.title ?? "");

  return (
    <div className="relative isolate flex h-full min-h-0 flex-col justify-end overflow-hidden bg-bg pr-10 pb-7 pl-6 max-[760px]:px-5">
      {image ? <img src={image} alt={`Portrait of ${name}`} className="panel-portrait -z-10" /> : <div aria-hidden="true" className="stage-empty absolute inset-0 -z-10" />}
      {character && (
        <div>
          <h2 className={`m-0 font-display leading-[0.95] font-extrabold [overflow-wrap:anywhere] ${name.length > 26 ? "text-[32px]" : "text-[46px]"}`}>
            <Link href={`/characters/${character.id}`} className="text-text no-underline hover:text-accent">
              {name}
            </Link>
          </h2>
          {role && <p className="m-0 mt-1 text-soft">{role}</p>}
        </div>
      )}

      <div role="tablist" aria-label="Chat panel" className="mt-4 flex flex-none gap-[22px]">
        {TABS.map((item) => {
          const on = item.id === tab;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${id}-${item.id}-tab`}
              aria-selected={on}
              aria-controls={`${id}-${item.id}`}
              onClick={() => setTab(item.id)}
              className={`min-h-11 cursor-pointer border-0 bg-transparent p-0 text-[15px] font-semibold ${on ? "text-text shadow-[inset_0_-2px_0_var(--color-accent)]" : "text-muted"}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 h-[clamp(172px,30dvh,300px)] flex-none overflow-y-auto text-soft">
        <div role="tabpanel" id={`${id}-profile`} aria-labelledby={`${id}-profile-tab`} hidden={tab !== "profile"} className="flex flex-col items-start gap-3">
          {character && (
            <div className="text-pretty [overflow-wrap:anywhere] [&_strong]:text-text">
              <Markdown text={character.bio} />
            </div>
          )}
          {personaName && (
            <p className="m-0">
              You play as <strong className="text-text">{personaName}</strong>
            </p>
          )}
          <Link href={`/characters/${characterId}`} className="flex min-h-11 items-center font-semibold text-text underline-offset-4">
            Character page
          </Link>
        </div>
        <div role="tabpanel" id={`${id}-memory`} aria-labelledby={`${id}-memory-tab`} hidden={tab !== "memory"} className="flex flex-col gap-3">
          <p className="m-0 whitespace-pre-wrap [overflow-wrap:anywhere]">
            {memory.text || "No memory yet. The memory keeps the facts of a long chat."}
          </p>
          <div>
            <MemoryButton label="Edit memory" chatId={chatId} memory={memory} onSaved={onMemorySaved} />
          </div>
        </div>
        <div role="tabpanel" id={`${id}-scenes`} aria-labelledby={`${id}-scenes-tab`} hidden={tab !== "scenes"}>
          {scenes.length === 0 ? (
            <p className="m-0">No scenes yet. A scene is a picture of this moment in the story. Make one with the picture button next to the text box.</p>
          ) : (
            <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
              {scenes.map((scene, index) => (
                <li key={scene.id}>
                  <a href={fileSrc(scene.url)} target="_blank" rel="noreferrer" className="block">
                    <img src={fileSrc(scene.url)} alt={`Scene image ${index + 1}`} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function PanelIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M15 4v16" />
    </svg>
  );
}

/** The button at the top of the chat that shows the character panel. The panel has its own button to hide it. */
export function ShowPanelButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="chat-round-btn ml-auto" aria-label="Show the character panel" onClick={onClick}>
      <PanelIcon />
    </button>
  );
}

/** The column of the character panel at the right of the chat. On a phone it covers the chat, so its button is an arrow back. */
export function PanelAside({ onClose, ...panel }: ChatPanelProps & { onClose: () => void }) {
  return (
    <aside
      aria-label="About the character"
      className="relative h-full w-[440px] flex-none max-[1100px]:w-[320px] max-[760px]:fixed max-[760px]:inset-0 max-[760px]:z-40 max-[760px]:w-full"
    >
      <button
        type="button"
        className="chat-round-btn absolute top-3 right-3.5 z-[1] max-[760px]:right-auto max-[760px]:left-3.5"
        aria-label="Hide the character panel"
        onClick={onClose}
      >
        <span className="max-[760px]:hidden">
          <PanelIcon />
        </span>
        <span className="min-[761px]:hidden">
          <BackIcon />
        </span>
      </button>
      <ChatPanel {...panel} />
    </aside>
  );
}
