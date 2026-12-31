import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatsView } from "./chats-view";

const replace = vi.fn();
const router = { replace };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const chat = {
  id: "chat1",
  title: "Lucan",
  character: { id: "c1", title: "Lucan Dray", chatName: "Lucan", avatarUrl: null },
  lastMessage: "*nods* Come in.",
  lastMessageAt: "2026-10-21T10:00:00.000Z",
  messageCount: 3,
};

function renderView(chats: () => Response, me: () => Response = () => Response.json({ id: "u1", name: "Tian" })) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.endsWith("/me") ? me() : chats())));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ChatsView />
    </QueryClientProvider>,
  );
}

describe("Your chats", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lists each chat with its last line and a link", async () => {
    renderView(() => Response.json({ items: [chat] }));
    const link = await screen.findByRole("link", { name: /Lucan.*nods.*Come in/ });
    expect(link).toHaveAttribute("href", "/chats/chat1");
  });

  it("with no chats, it sends the user to Discover", async () => {
    renderView(() => Response.json({ items: [] }));
    expect(await screen.findByRole("heading", { name: "Nobody is waiting yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Discover" })).toHaveAttribute("href", "/discover");
  });

  it("when the list does not load, Try again loads it", async () => {
    let fails = true;
    renderView(() => (fails ? Response.json({ error: "internal" }, { status: 500 }) : Response.json({ items: [chat] })));
    expect(await screen.findByText("Your chats did not load.")).toBeInTheDocument();
    fails = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: /Lucan/ })).toBeInTheDocument();
  });

  it("a visitor goes to /login", async () => {
    renderView(
      () => Response.json({ items: [] }),
      () => Response.json({ error: "unauthorized" }, { status: 401 }),
    );
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  });
});
