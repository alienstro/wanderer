import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CharacterCard, CharacterListResponse, TagSlug } from "@wanderer/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { takeFirstMessage } from "@/lib/first-message";
import { DiscoverView } from "./discover-view";

const replace = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push }), usePathname: () => "/discover" }));

function card(n: number): CharacterCard {
  return {
    id: `c${n}`,
    title: `Character ${n}`,
    chatName: "",
    avatarUrl: null,
    tags: [],
    chatCount: 0,
    likeCount: 0,
    creatorHandle: "tian",
    bioPreview: "", openingPreview: "",
  };
}

/** A visitor: /me gives 401. Other calls give the next answer of the list. */
function stubFetch(lists: CharacterListResponse[] = []) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.endsWith("/me")) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    return Response.json(lists.shift() ?? { items: [], nextCursor: null });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const chats = {
  items: [
    {
      id: "chat1",
      title: "Onnit",
      character: { id: "c9", title: "Onnit", chatName: "", avatarUrl: null },
      lastMessage: "*waves* See you soon!",
      lastMessageAt: "2026-10-21T10:00:00.000Z",
      messageCount: 1,
    },
  ],
};

/** A logged-in user: /me gives the user, /chats?latestPerCharacter=true the chats, /characters/for-you the For you list. */
function stubUser(options: { chats?: typeof chats; forYou?: CharacterCard[]; list?: CharacterCard[] } = {}) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.endsWith("/me")) {
      return Response.json({ id: "u1", name: "Robin", handle: "robin", replyChoicesOn: true, activeProxy: null });
    }
    if (url.endsWith("/chats?latestPerCharacter=true")) {
      return Response.json(options.chats ?? { items: [] });
    }
    if (url.endsWith("/characters/for-you")) {
      return Response.json({ items: options.forYou ?? [] });
    }
    return Response.json({ items: options.list ?? [], nextCursor: null });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderView(initial: CharacterListResponse, query: { q?: string; tag?: TagSlug; sort?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <DiscoverView initial={initial} q={query.q ?? ""} tag={query.tag ?? null} sort={query.sort === "newest" ? "newest" : "most_chats"} />
    </QueryClientProvider>,
  );
}

describe("DiscoverView", () => {
  beforeEach(() => {
    replace.mockReset();
    push.mockReset();
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("a click on the Noir chip puts tag=noir in the URL", async () => {
    stubFetch();
    renderView({ items: [card(1)], nextCursor: null });
    await userEvent.click(screen.getByRole("button", { name: "Noir" }));
    expect(replace).toHaveBeenCalledWith("/discover?tag=noir", { scroll: false });
  });

  it("the sort Most liked puts sort=most_liked in the URL", async () => {
    stubFetch();
    renderView({ items: [card(1)], nextCursor: null });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Sort" }), "Most liked");
    expect(replace).toHaveBeenCalledWith("/discover?sort=most_liked", { scroll: false });
  });

  it("a second click goes back to All", async () => {
    stubFetch();
    renderView({ items: [card(1)], nextCursor: null }, { tag: "noir" });
    expect(screen.getByRole("button", { name: "Noir" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Noir" }));
    expect(replace).toHaveBeenCalledWith("/discover", { scroll: false });
  });

  it("a search text puts q in the URL after a 300 ms pause", async () => {
    stubFetch();
    renderView({ items: [card(1)], nextCursor: null });
    await userEvent.type(screen.getByRole("searchbox", { name: "Search characters" }), "mira");
    expect(replace).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/discover?q=mira", { scroll: false }), { timeout: 1000 });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("a new q from outside, such as the Discover link, replaces the search text and does not put the old q back", async () => {
    stubFetch();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (q: string) => (
      <QueryClientProvider client={client}>
        <DiscoverView initial={{ items: [card(1)], nextCursor: null }} q={q} tag={null} sort="most_chats" />
      </QueryClientProvider>
    );
    const { rerender } = render(view("noir"));
    expect(screen.getByRole("searchbox", { name: "Search characters" })).toHaveValue("noir");

    rerender(view(""));
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(screen.getByRole("searchbox", { name: "Search characters" })).toHaveValue("");
    expect(replace).not.toHaveBeenCalled();
  });

  it("a late server answer for an earlier search does not overwrite the text that the user still types", async () => {
    stubFetch();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = (q: string) => (
      <QueryClientProvider client={client}>
        <DiscoverView initial={{ items: [card(1)], nextCursor: null }} q={q} tag={null} sort="most_chats" />
      </QueryClientProvider>
    );
    const { rerender } = render(view(""));
    const box = screen.getByRole("searchbox", { name: "Search characters" });
    await userEvent.type(box, "ab");
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/discover?q=ab", { scroll: false }), { timeout: 1000 });
    await userEvent.type(box, "c");
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/discover?q=abc", { scroll: false }), { timeout: 1000 });

    rerender(view("ab"));
    expect(box).toHaveValue("abc");
    rerender(view("abc"));
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(box).toHaveValue("abc");
    expect(replace).toHaveBeenCalledTimes(2);
  });

  it("a failed list fetch for a logged-in user shows an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/me")
          ? Response.json({ id: "u1", name: "Tian", email: "t@e.com", pictureUrl: null, handle: "tian", role: "user", suggestedHandle: null })
          : Response.json({ error: "server_error" }, { status: 500 }),
      ),
    );
    renderView({ items: [card(1)], nextCursor: null });
    expect(await screen.findByRole("heading", { name: "The characters did not load" })).toBeInTheDocument();
    expect(screen.queryByText("Character 1")).not.toBeInTheDocument();
  });

  it("Load more asks for the next cursor and adds the cards", async () => {
    const fetchMock = stubFetch([{ items: [card(2)], nextCursor: null }]);
    renderView({ items: [card(1)], nextCursor: "cursor-1" });

    await userEvent.click(await screen.findByRole("button", { name: "Load more" }));

    const grid = screen.getByRole("region", { name: "Characters" });
    expect(await within(grid).findByText("Character 2")).toBeInTheDocument();
    expect(within(grid).getByText("Character 1")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("cursor=cursor-1"), expect.anything());
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("the stage shows the first character with the opening, and a face puts another character on it", async () => {
    stubFetch();
    const second = { ...card(2), title: "Mira Vale, Ship Mechanic", chatName: "Mira", openingPreview: "*Mira looks up.* Hand me the wrench." };
    renderView({ items: [card(1), second], nextCursor: null });
    const stage = screen.getByRole("region", { name: "On stage" });
    expect(within(stage).getByRole("heading", { name: "Character 1" })).toBeInTheDocument();
    expect(within(stage).getByRole("link", { name: "Read about Character 1" })).toHaveAttribute("href", "/characters/c1");

    await userEvent.click(within(stage).getByRole("button", { name: "Mira Vale, Ship Mechanic" }));

    expect(within(stage).getByRole("heading", { name: "Mira Vale" })).toBeInTheDocument();
    expect(within(stage).getByText("Mira looks up.").tagName).toBe("EM");
    expect(within(stage).getByRole("link", { name: "Read about Mira" })).toHaveAttribute("href", "/characters/c2");
  });

  it("a reply on the stage starts a chat and keeps the text for the chat page", async () => {
    const answer = stubUser({ list: [card(1)] });
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
      init?.method === "POST" ? Response.json({ chat: { id: "new-chat" } }) : answer(url),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderView({ items: [card(1)], nextCursor: null });
    await userEvent.type(await screen.findByRole("textbox", { name: "Reply to Character 1" }), "Let me in.{Enter}");
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/chats/new-chat"));
    expect(takeFirstMessage("new-chat")).toBe("Let me in.");
    // A second read gives nothing, so a reload does not send the text again.
    expect(takeFirstMessage("new-chat")).toBeNull();
  });

  it("a search hides the stage, and a search with no result can be cleared", async () => {
    stubFetch();
    renderView({ items: [], nextCursor: null }, { q: "zzz" });
    expect(screen.queryByRole("region", { name: "On stage" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No one here by that name" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear the search" }));
    expect(replace).toHaveBeenCalledWith("/discover", { scroll: false });
  });

  it("the For you row shows the cards from /characters/for-you", async () => {
    stubUser({ chats, forYou: [{ ...card(7), title: "Haunt" }] });
    renderView({ items: [card(1)], nextCursor: null });
    const row = await screen.findByRole("region", { name: "For you" });
    expect(await within(row).findByText("Haunt")).toBeInTheDocument();
  });

  it("a visitor gets Log in to chat on the stage, and no For you row", async () => {
    stubFetch();
    renderView({ items: [card(1)], nextCursor: null });
    expect(await screen.findByRole("link", { name: "Log in to chat" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("region", { name: "For you" })).not.toBeInTheDocument();
  });
});
