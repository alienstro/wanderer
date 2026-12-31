import type { CharacterCard as Card } from "@wanderer/shared";
import Link from "next/link";
import { InlineMarkdown } from "@/components/ui/markdown";
import { fileSrc } from "@/lib/api";
import { chatsLabel, firstWords, likesLabel, nameAndRole } from "@/lib/format";

/**
 * A character in a list: the portrait, the name, the role, and the first words of the opening. A character that says
 * nothing in the opening shows the bio preview. The whole card links to the character page.
 * `status` is for the creator: it shows the state and the counts in place of the words, such as "Draft".
 * `wide` is the scene card with the start of the opening. `linked={false}` is for the form preview and the landing page.
 */
export function CharacterCard({ card, status, wide = false, linked = true }: { card: Card; status?: string; wide?: boolean; linked?: boolean }) {
  const { name, role } = nameAndRole(card.title);
  const body = (
    <>
      <span className="shot">
        {card.avatarUrl ? (
          <img src={fileSrc(card.avatarUrl)} alt="" loading="lazy" />
        ) : (
          <span aria-hidden="true" className="font-display text-[88px] leading-none font-extrabold text-soft">
            {card.title.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      <span className="cast-card-text">
        <span className="font-display text-[28px] leading-none font-extrabold [overflow-wrap:anywhere] max-[760px]:text-[24px]">{name}</span>
        {role && <span className="mt-[3px] text-sm text-muted">{role}</span>}
        {status ? (
          <span className="mt-2.5 text-[15px]">
            <span className="font-semibold text-accent">{status}</span>
            <span className="block text-soft">
              {chatsLabel(card.chatCount)}, {likesLabel(card.likeCount)}
            </span>
          </span>
        ) : wide ? (
          <span className="mt-3 line-clamp-5 leading-[1.42] [&_em]:text-muted">
            <InlineMarkdown text={card.openingPreview || card.bioPreview} />
          </span>
        ) : (
          <span className="mt-2.5 line-clamp-3 text-[15px] leading-[1.45] text-pretty">{firstWords(card.openingPreview) || card.bioPreview}</span>
        )}
      </span>
    </>
  );
  const className = `cast-card ${wide ? "cast-card-wide" : ""}`;
  return linked ? (
    <Link href={`/characters/${card.id}`} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
