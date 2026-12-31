import { type ReactNode, useId } from "react";

/** One part of a settings page: the title and a short line at the left, and the controls at the right. */
export function RowSection({ title, hint, children }: { title: ReactNode; hint?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid grid-cols-[260px_minmax(0,1fr)] gap-x-10 gap-y-5 max-[900px]:grid-cols-1">
      <div>
        <h2 id={id} className="m-0 font-display text-[32px] leading-none font-extrabold">
          {title}
        </h2>
        {hint && <p className="m-0 mt-2 text-muted">{hint}</p>}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-5 *:max-w-full">{children}</div>
    </section>
  );
}
