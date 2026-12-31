"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  type CharacterCard as CharacterCardData,
  type CharacterListResponse,
  type CharacterSort,
  TAGS,
  type TagSlug,
} from "@wanderer/shared";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CharacterCard } from "@/features/characters";
import { Stage } from "./stage";
import { apiFetch } from "@/lib/api";
import { useMe } from "@/lib/query-provider";

interface DiscoverQuery {
  q: string;
  tag: TagSlug | null;
  sort: CharacterSort;
}

const SEARCH_PAUSE_MS = 300;

/** A tag tab of the filter row. The pressed tab has a line under it. */
const TAB =
  "min-h-11 flex-none cursor-pointer border-0 bg-transparent p-0 font-semibold whitespace-nowrap text-muted hover:text-text aria-pressed:text-text aria-pressed:shadow-[inset_0_-2px_0_var(--color-accent)]";

const SORTS: Record<CharacterSort, string> = { most_chats: "Most chats", most_liked: "Most liked", newest: "Newest" };

/** One row on a wide screen, so the full list stays near the top. */
const FOR_YOU_COUNT = 6;

/** The cards after the first six are scene cards, so the page is not one even grid. */
const isSceneCard = (index: number) => index >= 6 && index < 9;

/** The query string of the Discover URL. It leaves out the default values. */
function discoverParams({ q, tag, sort }: DiscoverQuery, cursor: string | null = null): URLSearchParams {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (tag) params.set("tag", tag);
  if (sort !== "most_chats") params.set("sort", sort);
  if (cursor) params.set("cursor", cursor);
  return params;
}

function discoverHref(pathname: string, query: DiscoverQuery): string {
  const params = discoverParams(query).toString();
  return params ? `${pathname}?${params}` : pathname;
}

/** For you: characters with the tags of the user's chats. Nothing shows for a visitor or an empty list. */
function ForYouRow() {
  const { data: me } = useMe();
  const list = useQuery({
    queryKey: ["characters", "for-you", me?.id ?? null],
    queryFn: () => apiFetch<{ items: CharacterCardData[] }>("/characters/for-you"),
    enabled: Boolean(me),
  });
  const items = list.data?.items.slice(0, FOR_YOU_COUNT) ?? [];
  if (!me || items.length === 0) {
    return null;
  }
  return (
    <section id="for-you" aria-labelledby="for-you-h" className="flex scroll-mt-6 flex-col gap-4">
      <h2 id="for-you-h" className="m-0 font-display text-[34px] leading-none font-extrabold">
        For you
      </h2>
      <ul className="card-grid">
        {items.map((item) => (
          <li key={item.id} className="flex">
            <CharacterCard card={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The Discover page. The server renders the visitor list into `initial`. In the browser, a logged-in user
 * gets the list again with the session.
 */
export function DiscoverView({ initial, q, tag, sort }: DiscoverQuery & { initial: CharacterListResponse }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me, isPending: mePending } = useMe();
  const viewer = me?.id ?? null;
  const [text, setText] = useState(q);
  // The q of the URL that the view shows now, and the values that the search field put into the URL, oldest first.
  const [shownQ, setShownQ] = useState(q);
  const [pushed, setPushed] = useState<string[]>([]);
  if (q !== shownQ) {
    setShownQ(q);
    const at = pushed.indexOf(q);
    if (at >= 0) {
      // A late answer for a search of this field. The user can still type, so the text stays.
      setPushed(pushed.slice(at + 1));
    } else {
      // A q from outside, such as the Discover link or the back button.
      setPushed([]);
      setText(q);
    }
  }

  function go(next: DiscoverQuery) {
    router.replace(discoverHref(pathname, next), { scroll: false });
  }

  // The search starts after a pause in the typing, so each key does not load a new page.
  useEffect(() => {
    const wanted = text.trim();
    if (wanted === q || pushed.at(-1) === wanted) {
      return;
    }
    const timer = setTimeout(() => {
      setPushed((values) => [...values, wanted]);
      router.replace(discoverHref(pathname, { q: wanted, tag, sort }), { scroll: false });
    }, SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text, q, tag, sort, router, pathname, pushed]);

  const list = useInfiniteQuery({
    queryKey: ["characters", q, tag, sort, viewer],
    queryFn: ({ pageParam }) =>
      apiFetch<CharacterListResponse>(`/characters?${discoverParams({ q, tag, sort }, pageParam).toString()}`),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    // The server list is the visitor list, so only a visitor can use it as the first page.
    initialData: viewer ? undefined : { pages: [initial], pageParams: [null] },
    staleTime: 30_000,
    enabled: !mePending,
  });
  // A user list that failed must not show the visitor list in its place.
  const failed = viewer !== null && list.isError;
  const pages = list.data?.pages ?? (failed ? [] : [initial]);
  const items = pages.flatMap((page) => page.items);

  const searching = q !== "";

  return (
    <>
      <h1 className="sr-only">Discover</h1>
      {!searching && <Stage items={items} />}
      <div className="flex flex-col gap-7 px-10 pt-5 pb-14 max-[760px]:px-5">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div role="group" aria-label="Filter by tag" className="flex min-w-0 gap-5 overflow-x-auto [scrollbar-width:none]">
            <button type="button" className={TAB} aria-pressed={tag === null} onClick={() => go({ q, tag: null, sort })}>
              All
            </button>
            {TAGS.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={TAB}
                aria-pressed={tag === item.slug}
                onClick={() => go({ q, tag: tag === item.slug ? null : item.slug, sort })}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 max-[760px]:w-full">
            <select
              aria-label="Sort"
              value={sort}
              onChange={(event) => go({ q, tag, sort: event.target.value as CharacterSort })}
              className="field h-11 w-auto flex-none cursor-pointer py-0 font-semibold"
            >
              {Object.entries(SORTS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="search"
              aria-label="Search characters"
              value={text}
              maxLength={100}
              onChange={(event) => setText(event.target.value)}
              placeholder="Search characters"
              className="field h-11 w-60 min-w-0 max-[760px]:w-auto max-[760px]:flex-1"
            />
          </div>
        </div>

        {!searching && tag === null && <ForYouRow />}

        <section aria-label="Characters" className="flex flex-col gap-7">
          {searching && items.length > 0 && <h2 className="m-0 font-display text-[34px] leading-none font-extrabold">Characters for “{q}”</h2>}
          {failed ? (
            <div role="alert" className="flex flex-col items-center gap-3 py-20 text-center">
              <h2 className="m-0 font-display text-[44px] leading-none font-extrabold">The characters did not load</h2>
              <p className="m-0 text-soft">The problem is on our side or with your connection. Your chats are safe.</p>
              <button type="button" className="pill pill-accent mt-2" onClick={() => void list.refetch()}>
                Try again
              </button>
            </div>
          ) : items.length > 0 ? (
            <ul className="card-grid">
              {items.map((card, index) => {
                const wide = !searching && isSceneCard(index);
                return (
                  <li key={card.id} className={wide ? "col-span-2 flex" : "flex"}>
                    <CharacterCard card={card} wide={wide} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-3 py-20 text-center">
              <h2 className="m-0 font-display text-[44px] leading-none font-extrabold">{searching ? "No one here by that name" : "No one here yet"}</h2>
              <p className="m-0 text-soft">Try a different word, or make the character yourself.</p>
              <div className="mt-2 flex flex-wrap justify-center gap-2.5">
                {(searching || tag) && (
                  <button type="button" className="pill pill-soft" onClick={() => go({ q: "", tag: null, sort })}>
                    Clear the search
                  </button>
                )}
                <Link href="/create" className="pill pill-accent">
                  Create a character
                </Link>
              </div>
            </div>
          )}

          {list.hasNextPage && (
            <button
              type="button"
              className="pill pill-soft self-center"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              {list.isFetchingNextPage ? "Loading…" : "Load more"}
            </button>
          )}
        </section>
      </div>
    </>
  );
}
