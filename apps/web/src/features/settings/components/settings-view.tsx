"use client";

import { useQueryClient } from "@tanstack/react-query";
import { type MeResponse, REPLY_CHOICES_PROMPT_MAX, type UpdateMeRequest } from "@wanderer/shared";
import { type FormEvent, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { Field, Switch } from "@/components/ui/form-field";
import { RowSection } from "@/components/ui/row-section";
import { PlanSection } from "@/features/billing";
import { PersonasSection } from "@/features/personas";
import { DeleteAccount } from "./delete-account";
import { ModelList } from "./model-list";

function handleErrorText(error: unknown): string {
  if (error instanceof ApiError && error.code === "handle_taken") {
    return "This handle is taken.";
  }
  if (error instanceof ApiError && error.code === "invalid_handle") {
    return "Use 3 to 20 lowercase letters, numbers, or _.";
  }
  return "The handle was not saved. Try again.";
}

/** The account settings: the model, the personas, the reply choices with their instructions, the handle, and Delete account. */
export function SettingsView({ me }: { me: MeResponse }) {
  const queryClient = useQueryClient();
  const [handle, setHandle] = useState(me.handle ?? "");
  const [handleError, setHandleError] = useState<string | null>(null);
  const [handleSaved, setHandleSaved] = useState(false);
  const [choicesPrompt, setChoicesPrompt] = useState(me.replyChoicesPrompt);
  const [choicesPromptError, setChoicesPromptError] = useState(false);
  const [choicesPromptSaved, setChoicesPromptSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);

  /** Saves a change and puts the new /me answer in the cache, so the top bar and the chat see it at once. */
  async function save(path: string, method: string, body?: UpdateMeRequest): Promise<void> {
    const updated = await apiFetch<MeResponse>(path, { method, body: body ? JSON.stringify(body) : undefined });
    queryClient.setQueryData(["me"], updated);
  }

  async function saveHandle(event: FormEvent) {
    event.preventDefault();
    setHandleError(null);
    setHandleSaved(false);
    try {
      await save("/me", "PATCH", { handle: handle.trim() });
      setHandleSaved(true);
    } catch (error) {
      setHandleError(handleErrorText(error));
    }
  }

  async function saveChoicesPrompt(event: FormEvent) {
    event.preventDefault();
    setChoicesPromptError(false);
    setChoicesPromptSaved(false);
    try {
      await save("/me", "PATCH", { replyChoicesPrompt: choicesPrompt.trim() });
      setChoicesPromptSaved(true);
    } catch {
      setChoicesPromptError(true);
    }
  }

  async function change(path: string, method: string, body?: UpdateMeRequest) {
    setSaveError(false);
    try {
      await save(path, method, body);
    } catch {
      setSaveError(true);
    }
  }

  return (
    <div className="flex flex-col gap-13">
      <RowSection title="Model" hint="This model writes the next reply in each chat.">
        <ModelList />
      </RowSection>

      <PlanSection />

      <PersonasSection />

      <RowSection title="Chat">
        <Switch
          name="replyChoicesOn"
          label="Reply choices"
          hint="Show three reply choices after each AI reply. You can also change this in each chat."
          checked={me.replyChoicesOn}
          onChange={(on) => void change("/me", "PATCH", { replyChoicesOn: on })}
        />
        {saveError && (
          <p role="alert" className="m-0 text-error">
            The setting was not saved. Try again.
          </p>
        )}
        <form className="flex w-full flex-col gap-3.5" onSubmit={(event) => void saveChoicesPrompt(event)}>
          <Field
            name="replyChoicesPrompt"
            label="Reply choices instructions"
            error={choicesPromptError ? "The instructions were not saved. Try again." : undefined}
            hint={`${choicesPrompt.length}/${REPLY_CHOICES_PROMPT_MAX}`}
          >
            {({ inputId, describedBy }) => (
              <textarea
                id={inputId}
                className="field"
                rows={3}
                maxLength={REPLY_CHOICES_PROMPT_MAX}
                value={choicesPrompt}
                aria-describedby={describedBy}
                placeholder="For example: Write each choice as an action in *asterisks*."
                onChange={(event) => setChoicesPrompt(event.target.value)}
              />
            )}
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className="pill pill-soft">
              Save instructions
            </button>
            {choicesPromptSaved && <span role="status" className="text-soft">Saved.</span>}
          </div>
        </form>
      </RowSection>

      <RowSection title="Account">
        <form className="flex w-full flex-col gap-3.5" onSubmit={(event) => void saveHandle(event)}>
          <Field name="handle" label="Handle" error={handleError ?? undefined}>
            {({ inputId, describedBy }) => (
              <input
                id={inputId}
                className="field max-w-[420px]"
                value={handle}
                aria-invalid={handleError ? true : undefined}
                aria-describedby={describedBy}
                onChange={(event) => setHandle(event.target.value)}
              />
            )}
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className="pill pill-soft">
              Save handle
            </button>
            {handleSaved && <span role="status" className="text-soft">Saved.</span>}
          </div>
        </form>
        <DeleteAccount />
      </RowSection>
    </div>
  );
}
