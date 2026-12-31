"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PERSONA_LIMIT, type Persona } from "@wanderer/shared";
import { useState } from "react";
import { Modal, ModalClose } from "@/components/ui/modal";
import { RowSection } from "@/components/ui/row-section";
import { deletePersona, fetchPersonas, makeDefaultPersona, personasKey } from "../api";
import { PersonaDialog } from "./persona-dialog";

const LIMIT_TEXT = `You can save up to ${PERSONA_LIMIT} personas.`;

function DeleteModal({ persona, onDone, onClose }: { persona: Persona; onDone: () => void; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setError(null);
    setDeleting(true);
    try {
      await deletePersona(persona.id);
      onDone();
    } catch {
      setError("The persona did not delete. Try again.");
      setDeleting(false);
    }
  }

  return (
    <Modal title={`Delete ${persona.name}?`} onClose={onClose}>
      <p className="m-0 text-muted">Old chats keep this persona.</p>
      {error && (
        <p role="alert" className="m-0 text-error">
          {error}
        </p>
      )}
      <div className="flex gap-2.5">
        <button type="button" className="pill pill-danger" disabled={deleting} onClick={() => void remove()}>
          Delete
        </button>
        <ModalClose className="pill pill-ghost">Cancel</ModalClose>
      </div>
    </Modal>
  );
}

function PersonaRow({
  persona,
  onMakeDefault,
  onEdit,
  onDelete,
}: {
  persona: Persona;
  onMakeDefault: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <li aria-label={persona.name} className="flex min-w-0 flex-col gap-1.5 panel px-5 pt-5 pb-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 min-w-0 font-display text-[30px] leading-none font-extrabold [overflow-wrap:anywhere]">{persona.name}</h3>
        {persona.isDefault && <span className="font-semibold text-accent">Default</span>}
      </div>
      {persona.description && <p className="m-0 line-clamp-3 [overflow-wrap:anywhere] text-soft">{persona.description}</p>}
      <div className="mt-auto flex flex-wrap gap-x-5">
        <button type="button" className="text-btn" onClick={onEdit}>
          Edit
        </button>
        {!persona.isDefault && (
          <button type="button" className="text-btn" onClick={onMakeDefault}>
            Make default
          </button>
        )}
        <button type="button" className="text-btn text-on-danger" onClick={onDelete}>
          Delete
        </button>
      </div>
    </li>
  );
}

/** The Personas part of Settings. A new chat copies the default persona. */
export function PersonasSection() {
  const queryClient = useQueryClient();
  const personas = useQuery({ queryKey: personasKey, queryFn: fetchPersonas });
  const [deleting, setDeleting] = useState<Persona | null>(null);
  // "new" opens the dialog for a new persona. A persona opens it for an edit.
  const [editing, setEditing] = useState<Persona | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = personas.data?.personas ?? [];
  const full = list.length >= PERSONA_LIMIT;

  const reload = () => queryClient.invalidateQueries({ queryKey: personasKey });

  async function makeDefault(persona: Persona) {
    setError(null);
    try {
      queryClient.setQueryData(personasKey, await makeDefaultPersona(persona.id));
    } catch {
      setError("The default did not change. Try again.");
    }
  }

  return (
    <RowSection
      title={
        <>
          Personas{" "}
          <span className="text-muted">
            ({list.length} of {PERSONA_LIMIT})
          </span>
        </>
      }
      hint="Who you are in a story. A new chat uses your default persona."
    >
      {personas.isError && <p className="m-0 text-error">The personas did not load. Try again.</p>}
      <ul className="m-0 grid w-full list-none grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-4 p-0">
        {list.map((persona) => (
          <PersonaRow
            key={persona.id}
            persona={persona}
            onMakeDefault={() => void makeDefault(persona)}
            onEdit={() => setEditing(persona)}
            onDelete={() => setDeleting(persona)}
          />
        ))}
        <li className="flex">
          <button
            type="button"
            className="flex min-h-[132px] flex-1 cursor-pointer flex-col items-start justify-between gap-3 rounded-xl border-0 bg-surface p-5 text-left font-semibold text-text hover:bg-surface-2 disabled:cursor-not-allowed disabled:text-muted"
            disabled={full || personas.isPending}
            onClick={() => setEditing("new")}
          >
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add persona
          </button>
        </li>
      </ul>
      {full && <p className="m-0 text-muted">{LIMIT_TEXT}</p>}
      {error && (
        <p role="alert" className="m-0 text-error">
          {error}
        </p>
      )}
      {editing && (
        <PersonaDialog
          persona={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void reload();
          }}
        />
      )}
      {deleting && (
        <DeleteModal
          persona={deleting}
          onClose={() => setDeleting(null)}
          onDone={() => {
            setDeleting(null);
            void reload();
          }}
        />
      )}
    </RowSection>
  );
}
