"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/ui/form-field";
import { Modal, ModalClose } from "@/components/ui/modal";
import { apiFetch } from "@/lib/api";

const DELETE_WORD = "DELETE";

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [word, setWord] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(false);

  async function deleteAccount() {
    setDeleting(true);
    setError(false);
    try {
      await apiFetch("/me", { method: "DELETE" });
      queryClient.setQueryData(["me"], null);
      router.replace("/login");
    } catch {
      setError(true);
      setDeleting(false);
    }
  }

  return (
    <Modal title="Delete your account" onClose={onClose}>
      <p className="m-0 text-[17px]">You lose your characters, your chats, your models, your uploads, and your energy. A monthly plan ends at once. You cannot undo it.</p>
      <Field name="deleteWord" label={`Type ${DELETE_WORD} to confirm`}>
        {({ inputId, describedBy }) => (
          <input
            id={inputId}
            className="field"
            value={word}
            autoComplete="off"
            aria-describedby={describedBy}
            onChange={(event) => setWord(event.target.value)}
          />
        )}
      </Field>
      {error && (
        <p role="alert" className="m-0 text-error">
          The account was not deleted. Try again.
        </p>
      )}
      <div className="flex flex-wrap gap-2.5">
        <button type="button" className="pill pill-danger" disabled={word !== DELETE_WORD || deleting} onClick={() => void deleteAccount()}>
          Delete forever
        </button>
        <ModalClose className="pill pill-ghost">Cancel</ModalClose>
      </div>
    </Modal>
  );
}

/** The last part of Settings. The button opens a dialog that asks the user to type a word. */
export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2.5">
      <p className="m-0 max-w-[62ch] text-muted">
        If you delete your account, you lose your characters, your chats, your models, your uploads, and your energy. You cannot undo it.
        Your reports stay for the admin, without your name.
      </p>
      <button type="button" className="pill pill-danger" onClick={() => setOpen(true)}>
        Delete my account
      </button>
      {open && <DeleteDialog onClose={() => setOpen(false)} />}
    </div>
  );
}
