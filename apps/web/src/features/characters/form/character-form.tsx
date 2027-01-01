"use client";

import {
  type CharacterDetail,
  type CharacterInput,
  characterInputSchema,
  CHAT_NAME_MAX,
  characterTokenCounts,
  estimateTokens,
  OPENINGS_MAX,
  TAGS,
  TAGS_MAX,
  TITLE_MAX,
  type TagSlug,
} from "@wanderer/shared";
import { type ReactNode, useRef, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";
import { Field, Switch } from "@/components/ui/form-field";
import { BioToolbar } from "./bio-toolbar";
import { FormPreview } from "./form-preview";
import { OpeningsEditor } from "./openings-editor";

export type FormState = Omit<CharacterInput, "publish">;
type FieldName = keyof FormState;
type FieldErrors = Partial<Record<FieldName, string>>;

const REQUIRED_MESSAGES: Partial<Record<FieldName, string>> = {
  title: "Write a title.",
  bio: "Write a bio.",
  personality: "Write the personality.",
  openings: "Write the first opening.",
};

/** The form values of a saved character, or the empty values for a new character. */
export function initialFormState(detail?: CharacterDetail): FormState {
  return {
    title: detail?.title ?? "",
    chatName: detail?.chatName ?? "",
    bio: detail?.bio ?? "",
    tags: detail?.tags.map((tag) => tag.slug) ?? [],
    personality: detail?.definition?.personality ?? "",
    scenario: detail?.definition?.scenario ?? "",
    openings: detail?.openings.length ? detail.openings : [""],
    exampleDialogs: detail?.definition?.exampleDialogs ?? "",
    // The avatar URL is "/files/<id>".
    avatarFileId: detail?.avatarUrl?.split("/").pop() ?? null,
    isPublic: detail?.isPublic ?? true,
    definitionVisible: detail?.definitionVisible ?? true,
  };
}

/** Gives one message for each bad field, from the shared schema. */
function validate(input: CharacterInput): FieldErrors {
  const parsed = characterInputSchema.safeParse(input);
  if (parsed.success) {
    return {};
  }
  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as FieldName;
    if (errors[field]) {
      continue;
    }
    if (issue.code === "too_big") {
      errors[field] = `Use ${String(issue.maximum)} ${field === "openings" || field === "tags" ? "items" : "characters"} or less.`;
    } else {
      errors[field] = REQUIRED_MESSAGES[field] ?? "Check this field.";
    }
  }
  return errors;
}

export interface CharacterFormProps {
  /** The saved character for the edit form. A new character has no initial value. */
  initial?: CharacterDetail;
  onSaved: (detail: CharacterDetail) => void;
  /** The title of the page. */
  heading: string;
}

/** One part of the form, with its title and an optional line under it. */
function Part({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-5">
      <div>
        <h2 id={id} className="m-0 font-display text-[32px] leading-none font-extrabold">
          {title}
        </h2>
        {hint && <p className="m-0 mt-1.5 text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Two fields next to each other, when there is space. */
const PAIR = "grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] items-start gap-x-4 gap-y-5";

/** The create and edit form, in the order of spec section 4.4. The same schema checks it here and in the API. */
export function CharacterForm({ initial, onSaved, heading }: CharacterFormProps) {
  const [state, setState] = useState<FormState>(() => initialFormState(initial));
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const counts = characterTokenCounts(state);
  const isLive = initial !== undefined && initial.status !== "draft";

  function set(change: Partial<FormState>) {
    setState((current) => ({ ...current, ...change }));
  }

  function toggleTag(slug: TagSlug) {
    const has = state.tags.includes(slug);
    if (!has && state.tags.length >= TAGS_MAX) {
      return;
    }
    set({ tags: has ? state.tags.filter((tag) => tag !== slug) : [...state.tags, slug] });
  }

  async function save(publish: boolean) {
    const input: CharacterInput = { ...state, publish };
    const found = validate(input);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      // The buttons are at the top, so the focus goes to the first field with an error, in the order of the page.
      const selector = Object.keys(found).map((name) => `[data-field="${name}"]`).join(",");
      const first = formRef.current?.querySelector<HTMLElement>(selector);
      first?.scrollIntoView?.({ block: "center" });
      first?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
      return;
    }
    setSaving(true);
    try {
      const path = initial ? `/characters/${initial.id}` : "/characters";
      const detail = await apiFetch<CharacterDetail>(path, { method: initial ? "PATCH" : "POST", body: JSON.stringify(input) });
      onSaved(detail);
    } catch (error) {
      if (error instanceof ApiError && error.code === "title_taken") {
        setErrors({ title: "You already have a character with this title." });
      } else if (error instanceof ApiError && error.code === "invalid_avatar") {
        setFormError("The picture is not valid. Upload it again.");
      } else if (error instanceof ApiError && error.code === "not_safe_for_work") {
        setFormError("The text or the picture has sexual content. Wanderer is safe for work, so remove it to publish.");
      } else if (error instanceof ApiError && error.code === "content_check_failed") {
        setFormError("The content check did not answer. Save a draft, and publish it again later.");
      } else {
        setFormError("The character was not saved. Check the fields and try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  const badFields = Object.keys(errors).length;
  return (
    <form
      ref={formRef}
      className="mx-auto grid w-full max-w-[1280px] grid-cols-[420px_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-14 gap-y-11 px-10 pt-6 pb-16 max-[1100px]:grid-cols-[320px_minmax(0,1fr)] max-[1100px]:gap-x-9 max-[900px]:grid-cols-1 max-[900px]:grid-rows-none max-[900px]:gap-y-7 max-[900px]:px-4"
      onSubmit={(event) => event.preventDefault()}
      noValidate
    >
      <div className="flex flex-col gap-4 min-[901px]:col-start-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="page-title min-w-0">{heading}</h1>
          {/* A saved character that is not a draft keeps its status on "Save". Only "Move to drafts" takes it off Discover. */}
          <div className="flex gap-2.5">
            <button type="button" className="pill pill-soft" disabled={saving} onClick={() => void save(false)}>
              {isLive ? "Move to drafts" : "Save draft"}
            </button>
            <button type="button" className="pill pill-accent" disabled={saving} onClick={() => void save(true)}>
              {isLive ? "Save" : "Publish"}
            </button>
          </div>
        </div>
        {(formError || badFields > 0) && (
          <p role="alert" className="m-0 rounded-lg bg-surface-2 px-4 py-3 font-semibold text-error">
            {formError ?? `${badFields === 1 ? "1 field needs" : `${badFields} fields need`} your attention. The character was not saved.`}
          </p>
        )}
      </div>

      <FormPreview state={state} onChange={set} className="self-start min-[901px]:sticky min-[901px]:top-6 min-[901px]:col-start-1 min-[901px]:row-span-2 min-[901px]:row-start-1" />

      <div className="flex min-w-0 flex-col gap-11 min-[901px]:col-start-2">
        <Part id="basics-h" title="Basics">
          <div className={PAIR}>
            <Field name="title" label="Title" required error={errors.title} hint={`Text after a comma becomes the role. ${state.title.length}/${TITLE_MAX}`}>
              {({ inputId, describedBy }) => (
                <input
                  id={inputId}
                  className="field"
                  value={state.title}
                  maxLength={TITLE_MAX}
                  aria-describedby={describedBy}
                  aria-invalid={errors.title ? true : undefined}
                  placeholder="Mira Vale, Night Librarian"
                  onChange={(event) => set({ title: event.target.value })}
                />
              )}
            </Field>

            <Field name="chatName" label="Chat name" error={errors.chatName} hint="Leave this empty to use the title. The AI also uses this name.">
              {({ inputId, describedBy }) => (
                <input
                  id={inputId}
                  className="field"
                  value={state.chatName}
                  maxLength={CHAT_NAME_MAX}
                  aria-describedby={describedBy}
                  placeholder="The name shown in chat"
                  onChange={(event) => set({ chatName: event.target.value })}
                />
              )}
            </Field>
          </div>
            <Field name="bio" label="Bio" required error={errors.bio} hint={`${estimateTokens(state.bio)} tokens. Select text, then use the buttons to add Markdown.`}>
              {({ inputId, describedBy }) => (
                <div className="rounded-lg bg-surface-2 focus-within:shadow-[inset_0_0_0_2px_var(--color-focus)] has-aria-invalid:shadow-[inset_0_0_0_2px_var(--color-error)]">
                  <BioToolbar textareaRef={bioRef} value={state.bio} onChange={(bio) => set({ bio })} />
                  <textarea
                    id={inputId}
                    ref={bioRef}
                    className="field border-0 bg-transparent shadow-none focus:shadow-none"
                    rows={5}
                    value={state.bio}
                    aria-describedby={describedBy}
                    aria-invalid={errors.bio ? true : undefined}
                    placeholder="Who is this character, and what do they want?"
                    onChange={(event) => set({ bio: event.target.value })}
                  />
                </div>
              )}
            </Field>

            <div data-field="tags" className="flex flex-col gap-2">
              <span className="label" id="tags-label">
                Tags
              </span>
              <div role="group" aria-labelledby="tags-label" className="flex flex-wrap gap-2">
                {TAGS.map((tag) => (
                  <button key={tag.slug} type="button" className="chip" aria-pressed={state.tags.includes(tag.slug)} onClick={() => toggleTag(tag.slug)}>
                    {tag.label}
                  </button>
                ))}
              </div>
              <span className="hint">
                {state.tags.length} of {TAGS_MAX} tags.
              </span>
            </div>
        </Part>

        <Part id="openings-h" title="How the story opens" hint="This is the first thing that a player reads. Put actions in *asterisks*.">
          <div data-field="openings" className="flex flex-col gap-2.5">
            <OpeningsEditor value={state.openings} onChange={(openings) => set({ openings })} />
            {errors.openings && <span className="text-[15px] text-error">{errors.openings}</span>}
            <span className="hint">
              {state.openings.length} of {OPENINGS_MAX} openings. Players pick one of these to start a chat.
            </span>
          </div>
        </Part>

        <Part id="definition-h" title="Definition" hint="The AI reads this part to play your character.">
          <div className={PAIR}>
            <Field name="personality" label="Personality" required error={errors.personality} hint={`${estimateTokens(state.personality)} tokens`}>
              {({ inputId, describedBy }) => (
                <textarea
                  id={inputId}
                  className="field"
                  rows={4}
                  value={state.personality}
                  aria-describedby={describedBy}
                    aria-invalid={errors.personality ? true : undefined}
                  placeholder="How do they act, talk, and treat other people?"
                  onChange={(event) => set({ personality: event.target.value })}
                />
              )}
            </Field>

            <Field name="scenario" label="Scenario" error={errors.scenario} hint={`${estimateTokens(state.scenario)} tokens`}>
              {({ inputId, describedBy }) => (
                <textarea
                  id={inputId}
                  className="field"
                  rows={4}
                  value={state.scenario}
                  aria-describedby={describedBy}
                  placeholder="Where and when does the story happen?"
                  onChange={(event) => set({ scenario: event.target.value })}
                />
              )}
            </Field>
          </div>
            <Field name="exampleDialogs" label="Example dialogs" error={errors.exampleDialogs} hint="Use {{char}} and {{user}}.">
              {({ inputId, describedBy }) => (
                <textarea
                  id={inputId}
                  className="field"
                  rows={4}
                  value={state.exampleDialogs}
                  aria-describedby={describedBy}
                  placeholder={"{{user}}: Hi.\n{{char}}: *nods* Hello."}
                  onChange={(event) => set({ exampleDialogs: event.target.value })}
                />
              )}
            </Field>
          <p className="hint m-0">
            Total: {counts.total} tokens. Permanent: {counts.permanent} tokens.
          </p>
        </Part>

        <Part id="visibility-h" title="Who can see it" hint="You can change these after you save.">
            <Switch name="isPublic" label="Public" hint="It shows on Discover and in search. Off: only you see it." checked={state.isPublic} onChange={(isPublic) => set({ isPublic })} />
            <Switch
              name="definitionVisible"
              label="Definition visible"
              hint="Players can read the personality and scenario."
              checked={state.definitionVisible}
              onChange={(definitionVisible) => set({ definitionVisible })}
            />
        </Part>
      </div>
    </form>
  );
}
