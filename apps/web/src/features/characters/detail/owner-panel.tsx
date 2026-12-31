"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { CharacterDetail, CharacterInput } from "@wanderer/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { nameAndRole, statusLabel } from "@/lib/format";

const WHO_SEES_IT: Record<string, string> = {
  Draft: "This is a draft. Only you see it",
  Hidden: "An admin hid this character",
  Private: "Only you see this character",
  Published: "Everyone can see this character",
};

function Switch({ label, hint, checked, disabled, onChange }: { label: string; hint: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3.5">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-px size-[22px] flex-none accent-accent"
      />
      <span className="flex flex-col">
        <span className="font-bold">{label}</span>
        <span className="text-muted">{hint}</span>
      </span>
    </label>
  );
}

/** The settings that only the creator sees. Each change saves at once with PATCH. `confirming` shows the delete question. */
export function OwnerPanel({
  detail,
  confirming,
  onSaved,
  onCancelDelete,
}: {
  detail: CharacterDetail;
  confirming: boolean;
  onSaved: (detail: CharacterDetail) => void;
  onCancelDelete: () => void;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(change: Partial<CharacterInput>) {
    setSaving(true);
    setError(null);
    try {
      const saved = await apiFetch<CharacterDetail>(`/characters/${detail.id}`, { method: "PATCH", body: JSON.stringify(change) });
      onSaved(saved);
      void queryClient.invalidateQueries({ queryKey: ["characters"] });
    } catch {
      setError("The change was not saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/characters/${detail.id}`, { method: "DELETE" });
      void queryClient.invalidateQueries({ queryKey: ["characters"] });
      router.push("/my-characters");
    } catch {
      setError("The character was not deleted. Try again.");
      setSaving(false);
    }
  }

  return (
    <aside aria-label="Character settings" className="mx-auto flex w-full max-w-[840px] flex-col gap-4">
      {confirming && (
        <div role="group" aria-labelledby="delete-h" className="panel flex flex-col gap-3 p-6">
          <h2 id="delete-h" className="m-0 font-display text-[30px] leading-none font-extrabold [overflow-wrap:anywhere]">
            Delete {nameAndRole(detail.title).name}?
          </h2>
          <p className="m-0 text-soft">You cannot undo this.</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" className="pill pill-danger" disabled={saving} onClick={() => void remove()}>
              Yes, delete
            </button>
            {/* The focus moves here, so the browser scrolls to the question and a keyboard user is in it. */}
            <button type="button" className="pill pill-ghost" autoFocus onClick={onCancelDelete}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <div className="panel flex flex-col gap-4 p-6">
        <h2 className="m-0 font-display text-[30px] leading-none font-extrabold">{WHO_SEES_IT[statusLabel(detail)]}</h2>
        <Switch
          label="Public"
          hint="It shows on Discover and in search."
          checked={detail.isPublic}
          disabled={saving}
          onChange={(isPublic) => void save({ isPublic })}
        />
        <Switch
          label="Definition visible"
          hint="Players can read the personality and scenario."
          checked={detail.definitionVisible}
          disabled={saving}
          onChange={(definitionVisible) => void save({ definitionVisible })}
        />
      </div>
      {error && (
        <p role="alert" className="m-0 text-error">
          {error}
        </p>
      )}
    </aside>
  );
}
