import Link from "next/link";
import type { ReactNode } from "react";
import { PublicHeader } from "@/components/ui/public-header";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

const LEGAL_PAGES = [
  { href: "/terms", title: "Terms of Service" },
  { href: "/privacy", title: "Privacy Policy" },
] as const;

type LegalHref = (typeof LEGAL_PAGES)[number]["href"];

/** Writes a version such as "2026-10-21" as "21 October 2026". */
function formatVersion(version: string): string {
  return new Date(`${version}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** A list in a legal section. The "cross" marker is for things that are not allowed. */
export function LegalList({ items, marker = "dot" }: { items: readonly string[]; marker?: "dot" | "cross" }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          {marker === "cross" ? (
            <svg
              viewBox="0 0 24 24"
              className="mt-[6px] size-[18px] flex-none text-error"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              aria-hidden
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M5.6 5.6l12.8 12.8" />
            </svg>
          ) : (
            <span className="mt-[12px] size-1.5 flex-none rounded-full bg-accent-hover" aria-hidden />
          )}
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** The layout of the Terms and Privacy pages: the links to both and the list of sections at the left, and the text. */
export function LegalPage({
  current,
  lead,
  updated,
  sections,
}: {
  current: LegalHref;
  lead: string;
  updated: string;
  sections: readonly LegalSection[];
}) {
  const title = LEGAL_PAGES.find((page) => page.href === current)?.title;
  return (
    <div className="min-h-dvh">
      <PublicHeader />
      <main className="mx-auto grid w-full max-w-[1160px] grid-cols-[260px_minmax(0,1fr)] items-start gap-10 px-10 pt-10 pb-20 max-[900px]:grid-cols-1 max-[900px]:gap-6 max-[760px]:px-4">
        <div className="flex flex-col gap-4 min-[901px]:sticky min-[901px]:top-20 min-[901px]:max-h-[calc(100dvh-96px)] min-[901px]:overflow-y-auto">
          <nav aria-label="Legal pages" className="flex flex-col max-[900px]:flex-row max-[900px]:gap-6">
            {LEGAL_PAGES.map((page) => (
              <Link
                key={page.href}
                href={page.href}
                aria-current={page.href === current ? "page" : undefined}
                className="flex min-h-11 items-center text-muted no-underline hover:text-text aria-[current=page]:font-bold aria-[current=page]:text-text"
              >
                {page.title}
              </Link>
            ))}
          </nav>
          <nav aria-label="On this page" className="flex flex-col max-[900px]:hidden">
            {sections.map((section) => (
              <a key={section.id} href={`#${section.id}`} className="flex min-h-9 items-center text-soft no-underline hover:text-text hover:underline">
                {section.title}
              </a>
            ))}
          </nav>
        </div>
        <article className="flex max-w-[68ch] min-w-0 flex-col gap-9">
          <div className="flex flex-col gap-2.5">
            <h1 className="page-title">{title}</h1>
            <p className="m-0 text-lg text-soft">{lead}</p>
            <p className="m-0 text-muted">
              Updated <time dateTime={updated}>{formatVersion(updated)}</time>
            </p>
          </div>
          {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="flex scroll-mt-20 flex-col gap-2.5">
              <h2 id={`${section.id}-title`} className="m-0 font-display text-[32px] leading-none font-extrabold">
                {section.title}
              </h2>
              <div className="flex flex-col gap-3 text-lg leading-[1.6] [&_p]:m-0">{section.body}</div>
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
