"use client";

import { openingPreview } from "@wanderer/shared";
import { InlineMarkdown } from "@/components/ui/markdown";
import { nameAndRole } from "@/lib/format";
import { AvatarField } from "./avatar-field";
import type { FormState } from "./character-form";
import { TavernImport } from "./tavern-import";

/** The character as it stands on the character page with the current values. The picture buttons are here too. */
export function FormPreview({ state, onChange, className }: { state: FormState; onChange: (change: Partial<FormState>) => void; className: string }) {
  const { name, role } = nameAndRole(state.title.trim());
  return (
    <section aria-label="Preview" className={className}>
      <AvatarField
        value={state.avatarFileId}
        onChange={(avatarFileId) => onChange({ avatarFileId })}
        // A card fills only the fields that it has. The other fields keep what the user typed. A JSON card keeps the picture.
        actions={<TavernImport onImported={(draft, avatarFileId) => onChange(avatarFileId ? { ...draft, avatarFileId } : draft)} />}
      >
        <div className={`relative min-w-0 ${state.avatarFileId ? "min-[901px]:-mt-[84px]" : "mt-5"}`}>
          <p className="m-0 font-display text-[54px] leading-[0.95] font-extrabold [overflow-wrap:anywhere] max-[900px]:text-[32px]">{name || "Untitled"}</p>
          <p className="m-0 mt-1 text-[17px] text-soft min-[901px]:min-h-[26px]">{role}</p>
          <p className="m-0 mt-3.5 line-clamp-5 text-[19px] leading-[1.45] max-[900px]:hidden [&_em]:text-muted">
            <InlineMarkdown text={openingPreview(state.openings[0] ?? "")} />
          </p>
        </div>
      </AvatarField>
    </section>
  );
}
