import { type ReactNode, useId } from "react";

/** A form field with its label, its hint, and its error. The children get the IDs for the input. */
export function Field({
  name,
  label,
  required,
  hint,
  error,
  children,
}: {
  name: string;
  label: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  children: (ids: { inputId: string; describedBy: string | undefined }) => ReactNode;
}) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div data-field={name} className="flex flex-col gap-2">
      <label htmlFor={inputId} className="label">
        {label}
        {required && (
          <span className="text-accent" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      {children({ inputId, describedBy })}
      {error && (
        <span id={errorId} className="text-[15px] text-error">
          {error}
        </span>
      )}
      {hint && (
        <span id={hintId} className="hint">
          {hint}
        </span>
      )}
    </div>
  );
}

/** An on/off setting: a checkbox with its label and hint at the right. A click on the text changes it too. */
export function Switch({
  name,
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const hintId = useId();
  return (
    <label data-field={name} className="flex min-h-12 cursor-pointer items-start gap-3.5">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-describedby={hintId}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-px size-[22px] flex-none accent-accent"
      />
      <span className="flex flex-col">
        <span className="font-bold">{label}</span>
        <span id={hintId} className="text-muted">
          {hint}
        </span>
      </span>
    </label>
  );
}
