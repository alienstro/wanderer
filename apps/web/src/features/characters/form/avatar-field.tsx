"use client";

import { type ReactNode, useId, useState } from "react";
import { ApiError, fileSrc } from "@/lib/api";
import { BAD_IMAGE_MESSAGE, isAllowedImage, uploadImage } from "./image-file";

/** The preview stays in view next to the form, so the picture leaves space for the text and the buttons under it. */
const FITS_THE_WINDOW = "min-[901px]:max-h-[max(280px,calc(100dvh-400px))]";

/**
 * The picture of the character at its real size, with the buttons under it. It checks the type and the size of a file
 * first, so a bad file sends no request. `children` stands on the lower edge of the picture, and `actions` goes next
 * to the buttons.
 */
export function AvatarField({
  value,
  onChange,
  children,
  actions,
}: {
  value: string | null;
  onChange: (fileId: string | null) => void;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const inputId = useId();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) {
      return;
    }
    setError(null);
    if (!isAllowedImage(file)) {
      setError(BAD_IMAGE_MESSAGE);
      return;
    }
    setBusy(true);
    try {
      const uploaded = await uploadImage<{ id: string; url: string }>("/files", file);
      onChange(uploaded.id);
    } catch (caught) {
      setError(caught instanceof ApiError && caught.status === 400 ? BAD_IMAGE_MESSAGE : "The upload failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const picker = (
    <label htmlFor={inputId} className={`pill relative focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${value ? "pill-soft" : "pill-light"}`}>
      {busy ? "Uploading…" : value ? "Change picture" : "Choose a picture"}
      <input
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={busy}
        className="absolute size-px opacity-0"
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </label>
  );

  return (
    <div data-field="avatar" className="flex flex-col gap-4">
      <div className={value ? "max-[900px]:flex max-[900px]:items-end max-[900px]:gap-4" : ""}>
        {value ? (
          <img
            src={fileSrc(`/files/${value}`)}
            alt="Your picture of the character"
            className={`portrait-fade block aspect-[3/4] w-full rounded-t-xl object-cover object-[50%_15%] max-[900px]:w-[120px] max-[900px]:flex-none ${FITS_THE_WINDOW}`}
          />
        ) : (
          <div className={`stage-empty flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-xl p-8 text-center max-[900px]:aspect-auto ${FITS_THE_WINDOW}`}>
            <p className="m-0 text-[19px] font-semibold">No picture yet</p>
            <p className="m-0 text-soft">PNG, JPG, or WebP, 5 MB or less.</p>
            {picker}
          </div>
        )}
        {children}
      </div>
      {error && (
        <span role="alert" className="text-error">
          {error}
        </span>
      )}
      <div className="flex flex-wrap items-start gap-2.5">
        {value && (
          <>
            {picker}
            <button type="button" className="pill pill-ghost" onClick={() => onChange(null)}>
              Remove picture
            </button>
          </>
        )}
        {actions}
      </div>
    </div>
  );
}
