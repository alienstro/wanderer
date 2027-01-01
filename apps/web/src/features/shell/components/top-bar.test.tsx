import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { EnergyView } from "@wanderer/shared";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PhoneBar } from "./phone-bar";
import { TopBar } from "./top-bar";
import { VisitorFooter } from "./visitor-footer";
import { YouView } from "./you-view";

const replace = vi.fn();
let pathname = "/";
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => pathname }));

const me = {
  id: "u1",
  name: "Tian",
  email: "tian@example.com",
  pictureUrl: null,
  handle: "tian",
  role: "user",
  replyChoicesOn: true,
  activeProxy: { id: "p1", name: "OpenRouter", model: "deepseek/deepseek-chat" } as { id: string; name: string; model: string } | null,
  suggestedHandle: null,
};

const chats = {
  items: [
    {
      id: "chat1",
      title: "Onnit",
      character: { id: "c1", title: "Onnit", chatName: "", avatarUrl: null },
      lastMessage: "*waves*",
      lastMessageAt: "2026-10-21T10:00:00.000Z",
      messageCount: 1,
    },
  ],
};

/** 00:00 UTC is 8:00 AM in Manila. The tests set TZ to Asia/Manila. */
const REFILL = "2026-10-26T00:00:00.000Z";

const ownEnergy: EnergyView = {
  balance: 40,
  dailyEnergy: 50,
  planEnergy: 0,
  packEnergy: 0,
  nextRefillAt: REFILL,
  model: "own",
  freeModelName: null,
  prices: { reply: 0, choices: 0, memory: 0, scene: 5 },
};

const freeEnergy: EnergyView = {
  ...ownEnergy,
  balance: 12,
  model: "free",
  freeModelName: "Gemma",
  prices: { reply: 2, choices: 0.5, memory: 1, scene: 5 },
};

/** Answers /me with the user, /energy with the energy (or a 500 for null), and /chats with the chat list. */
function stubApi(user: typeof me | null = me, energy: EnergyView | null = ownEnergy) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.endsWith("/me")) {
      return user ? Response.json(user) : Response.json({ error: "unauthorized" }, { status: 401 });
    }
    if (url.endsWith("/energy")) {
      return energy ? Response.json(energy) : Response.json({ error: "internal" }, { status: 500 });
    }
    return url.includes("/chats") ? Response.json(chats) : Response.json({ error: "not_found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderWithClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const openMenu = async () => userEvent.click(await screen.findByRole("button", { name: "Account menu" }));

describe("top bar", () => {
  beforeEach(() => {
    replace.mockReset();
    pathname = "/";
    vi.stubEnv("TZ", "Asia/Manila");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("shows Discover, My characters and Create, and marks the current page", async () => {
    pathname = "/my-characters";
    stubApi();
    renderWithClient(<TopBar />);
    expect(await screen.findByRole("link", { name: "Create" })).toHaveAttribute("href", "/create");
    expect(screen.getByRole("link", { name: "Discover" })).toHaveAttribute("href", "/discover");
    expect(screen.getByRole("link", { name: "Discover" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "My characters" })).toHaveAttribute("aria-current", "page");
  });

  it("the account menu shows the @handle, and Log out calls POST /auth/logout and goes to /login", async () => {
    const answer = stubApi();
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
      url.endsWith("/auth/logout") && init?.method === "POST" ? new Response(null, { status: 204 }) : answer(url),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderWithClient(<TopBar />);

    await openMenu();
    expect(screen.getByText("@tian")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: "Log out" }));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/logout$/), expect.objectContaining({ method: "POST" }));
  });

  it("the account menu links to Settings, and hides Admin from a user", async () => {
    stubApi();
    renderWithClient(<TopBar />);
    await openMenu();
    expect(screen.getByRole("menuitem", { name: "Settings" })).toHaveAttribute("href", "/settings");
    expect(screen.queryByRole("menuitem", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("the account menu links to /admin for the admin", async () => {
    stubApi({ ...me, role: "admin" });
    renderWithClient(<TopBar />);
    await openMenu();
    expect(screen.getByRole("menuitem", { name: "Admin" })).toHaveAttribute("href", "/admin");
  });

  it("Escape and a move of the focus out of the menu close the account menu", async () => {
    stubApi();
    renderWithClient(
      <>
        <TopBar />
        <button type="button">Outside</button>
      </>,
    );
    await openMenu();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menuitem", { name: "Settings" })).not.toBeInTheDocument();

    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("menuitem", { name: "Settings" })).not.toBeInTheDocument();
  });

  it("a visitor sees Log in, and no faces, energy, Create or account menu", async () => {
    stubApi(null);
    renderWithClient(<TopBar />);
    expect(await screen.findByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("navigation", { name: "Your chats" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Energy|Create/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Account menu" })).not.toBeInTheDocument();
  });

  it("shows one face for each character, five at most, and marks the open chat", async () => {
    const items = Array.from({ length: 6 }, (_, i) => ({ ...chats.items[0], id: `chat${i}`, title: `Friend ${i}` }));
    const answer = stubApi();
    const fetchMock = vi.fn(async (url: string) => (url.includes("/chats") ? Response.json({ items }) : answer(url)));
    vi.stubGlobal("fetch", fetchMock);
    pathname = "/chats/chat1";
    renderWithClient(<TopBar />);

    const open = await screen.findByRole("link", { name: "Chat with Friend 1" });
    expect(open).toHaveAttribute("href", "/chats/chat1");
    expect(open).toHaveAttribute("aria-current", "page");
    expect(screen.getAllByRole("link", { name: /Chat with/ })).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Your chats" })).toHaveAttribute("href", "/chats");
    // The API gives the newest chat of each character, so the bar must ask for that list.
    expect(fetchMock.mock.calls.some(([url]) => url.includes("latestPerCharacter=true"))).toBe(true);
  });

  it("the energy shows the balance, with the full text and the local refill time as its name", async () => {
    stubApi({ ...me, activeProxy: null }, freeEnergy);
    renderWithClient(<TopBar />);
    const link = await screen.findByRole("link", { name: "Energy 12 / 50. Refills at 8:00 AM." });
    expect(link).toHaveAttribute("href", "/settings/models");
    expect(link).toHaveTextContent("12");
  });

  it("the energy adds the paid energy to the balance and names each paid balance", async () => {
    stubApi({ ...me, activeProxy: null }, { ...freeEnergy, planEnergy: 3, packEnergy: 5 });
    renderWithClient(<TopBar />);
    const link = await screen.findByRole("link", { name: "Energy 12 / 50. Plan 3. Pack 5. Refills at 8:00 AM." });
    expect(link).toHaveTextContent("20");
  });

  it('a user with an own model sees "Energy for scenes"', async () => {
    stubApi(me, ownEnergy);
    renderWithClient(<TopBar />);
    expect(await screen.findByRole("link", { name: /^Energy for scenes 40 \/ 50/ })).toBeInTheDocument();
  });

  it('a user with no model sees "Add a model"', async () => {
    stubApi({ ...me, activeProxy: null }, { ...ownEnergy, model: null });
    renderWithClient(<TopBar />);
    expect(await screen.findByRole("link", { name: "Add a model" })).toHaveAttribute("href", "/settings/models");
  });

  it("when GET /energy fails, the bar shows no energy", async () => {
    const fetchMock = stubApi(me, null);
    renderWithClient(<TopBar />);
    await screen.findByRole("link", { name: "Create" });
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/energy"))).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByRole("link", { name: /Energy/ })).not.toBeInTheDocument();
  });
});

describe("phone bar", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a user gets Discover, Chats, Create and You, and the current page has the mark", async () => {
    pathname = "/chats";
    stubApi();
    renderWithClient(<PhoneBar />);
    expect(await screen.findByRole("link", { name: "You" })).toHaveAttribute("href", "/you");
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Discover", "Chats", "Create", "You"]);
    expect(screen.getByRole("link", { name: "Chats" })).toHaveAttribute("aria-current", "page");
  });

  it("does not show in a chat, because the chat needs the full height", () => {
    pathname = "/chats/chat1";
    stubApi();
    renderWithClient(<PhoneBar />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("a visitor gets Discover and Log in", () => {
    pathname = "/discover";
    stubApi(null);
    renderWithClient(<PhoneBar />);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Discover", "Log in"]);
  });
});

describe("visitor footer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("gives a visitor the 18+ note with the Terms and Privacy links", async () => {
    stubApi(null);
    renderWithClient(<VisitorFooter />);
    expect(await screen.findByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });
});

describe("You page", () => {
  beforeEach(() => vi.stubEnv("TZ", "Asia/Manila"));

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("shows the energy with a bar and the active model", async () => {
    stubApi({ ...me, activeProxy: null }, freeEnergy);
    renderWithClient(<YouView />);
    expect(await screen.findByText("12 / 50")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Energy" }).style.width).toBe("24%");
    expect(screen.getByRole("link", { name: "Model Gemma" })).toHaveAttribute("href", "/settings/models");
  });

  it("a balance above the daily amount fills the bar to 100%", async () => {
    stubApi(me, { ...ownEnergy, balance: 80 });
    renderWithClient(<YouView />);
    expect((await screen.findByRole("meter", { name: "Energy" })).style.width).toBe("100%");
    expect(screen.getByRole("link", { name: "Model OpenRouter" })).toBeInTheDocument();
  });

  it("only the admin gets the Admin link", async () => {
    stubApi({ ...me, role: "admin" });
    renderWithClient(<YouView />);
    expect(await screen.findByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
  });
});
