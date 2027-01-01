import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ChatDetail, ChatStreamEvent, EnergyView, MessageView } from "@wanderer/shared";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/toaster";
import { ApiError } from "@/lib/api";
import { ChatView } from "@/features/chats/components/chat-view";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/chats/chat1" }));

type StreamOptions = { signal: AbortSignal; onEvent: (event: ChatStreamEvent) => void };
const streamMock = vi.fn<(path: string, body: unknown, options: StreamOptions) => Promise<void>>();
vi.mock("@/features/chats/chat-stream", () => ({
  streamChat: (path: string, body: unknown, options: StreamOptions) => streamMock(path, body, options),
}));

function message(id: string, role: MessageView["role"], content: string, position: number): MessageView {
  return { id, role, content, position, editedAt: null, createdAt: "2026-10-21T00:00:00.000Z" };
}

const detail: ChatDetail = {
  chat: {
    id: "chat1",
    title: "Onnit",
    character: { id: "c1", title: "Onnit", chatName: "", avatarUrl: null },
    lastMessage: "Hi!",
    lastMessageAt: "2026-10-21T00:00:00.000Z",
    messageCount: 1,
  },
  messages: [message("m0", "assistant", "Hi!", 0)],
  memory: { text: "", throughPosition: null },
  canSend: true,
  opening: { index: 0, count: 1 },
  scenes: [],
  personaName: null,
};

const SETS = [
  ["Hello!", "Who are you?", "*waves back*"],
  ["Tell me more.", "Why?", "Sure."],
];

const energy: EnergyView = {
  balance: 12,
  dailyEnergy: 50,
  planEnergy: 0,
  packEnergy: 0,
  nextRefillAt: "2026-10-26T00:00:00.000Z",
  freeModelName: "Gemma",
  prices: { reply: 2, choices: 0.5, memory: 1, scene: 5 },
};

function stubApi(options: { replyChoicesOn?: boolean; choicesStatus?: number; choicesGate?: Promise<void> } = {}) {
  let me = {
    id: "u1",
    name: "Robin",
    pictureUrl: null,
    replyChoicesOn: options.replyChoicesOn ?? true,
  };
  let round = 0;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/me") && init?.method === "PATCH") {
      me = { ...me, ...(JSON.parse(String(init.body)) as { replyChoicesOn: boolean }) };
      return Response.json(me);
    }
    if (url.endsWith("/me")) {
      return Response.json(me);
    }
    if (url.endsWith("/energy")) {
      return Response.json(energy);
    }
    if (url.endsWith("/choices")) {
      await options.choicesGate;
      if (options.choicesStatus) {
        return Response.json({ error: "choices_failed" }, { status: options.choicesStatus });
      }
      return Response.json({ choices: SETS[round++ % SETS.length] });
    }
    return url.endsWith("/chats/chat1") ? Response.json(detail) : Response.json({ error: "not_found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Each send streams one short reply. */
function replyWith(content: string) {
  let n = 10;
  streamMock.mockImplementation(async (_path, body, { onEvent }) => {
    const text = (body as { content: string }).content;
    onEvent({ type: "start", userMessage: message(`u${n}`, "user", text, n) });
    onEvent({ type: "done", message: message(`a${n}`, "assistant", content, n + 1) });
    n += 2;
  });
}

function withClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      {ui}
      <Toaster />
    </QueryClientProvider>,
  );
}

async function send(text: string) {
  await userEvent.type(await screen.findByRole("textbox", { name: "Message" }), text);
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
}

const choicesCalls = (fetchMock: ReturnType<typeof stubApi>) =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/choices")).length;

describe("reply choices", () => {
  beforeEach(() => {
    streamMock.mockReset();
  });

  afterEach(() => {
    toast.dismiss();
    vi.unstubAllGlobals();
  });

  it("after done, three choices show, and a click on one sends its text", async () => {
    stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    expect(await screen.findByRole("button", { name: "Who are you?" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^(Hello!|Who are you\?|waves back)$/ })).toHaveLength(3);
    await userEvent.click(screen.getByRole("button", { name: "Who are you?" }));
    await vi.waitFor(() => expect(streamMock).toHaveBeenLastCalledWith("/chats/chat1/messages", { content: "Who are you?" }, expect.anything()));
  });

  it("a choice shows its *action* part in italic, without the asterisks", async () => {
    stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    const choice = await screen.findByRole("button", { name: "waves back" });
    expect(choice.querySelector("em")).toHaveTextContent("waves back");
    expect(choice).not.toHaveTextContent("*");
  });

  it("while the choices load, the list holds its place and says that it is busy", async () => {
    let open: () => void = () => {};
    stubApi({ choicesGate: new Promise<void>((resolve) => (open = resolve)) });
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    const list = await screen.findByRole("group", { name: "Reply choices" });
    expect(list).toHaveAttribute("aria-busy", "true");
    expect(within(list).getByText("Loading reply choices")).toBeInTheDocument();
    expect(list.querySelectorAll(".choice-placeholder .typing")).toHaveLength(3);
    open();
    expect(await screen.findByRole("button", { name: "Hello!" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Reply choices" })).toHaveAttribute("aria-busy", "false");
  });

  it('"New choices" loads the energy again, because a set of choices costs energy', async () => {
    const fetchMock = stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    const list = await screen.findByRole("group", { name: "Reply choices" });
    await within(list).findByRole("button", { name: "Hello!" });
    const energyCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/energy")).length;
    await waitFor(() => expect(energyCalls()).toBeGreaterThan(0));
    const before = energyCalls();
    await userEvent.click(screen.getByRole("button", { name: "New choices" }));
    await within(list).findByRole("button", { name: "Sure." });
    await waitFor(() => expect(energyCalls()).toBe(before + 1));
  });

  it('"New choices" sits in the bar of the text box, not in the list of choices', async () => {
    stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    const list = await screen.findByRole("group", { name: "Reply choices" });
    await within(list).findByRole("button", { name: "Hello!" });
    expect(within(list).queryByRole("button", { name: "New choices" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New choices" })).toBeInTheDocument();
  });

  it('"New choices" asks again and shows the new set', async () => {
    stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    await screen.findByRole("button", { name: "Hello!" });
    await userEvent.click(screen.getByRole("button", { name: "New choices" }));
    expect(await screen.findByRole("button", { name: "Tell me more." })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hello!" })).not.toBeInTheDocument();
  });

  it("a 502 answer shows no choices and no error text", async () => {
    const fetchMock = stubApi({ choicesStatus: 502 });
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    await vi.waitFor(() => expect(choicesCalls(fetchMock)).toBe(1));
    expect(screen.queryByRole("button", { name: "New choices" })).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("the switch off sends PATCH /me { replyChoicesOn: false } and hides the choices", async () => {
    const fetchMock = stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    await screen.findByRole("button", { name: "Hello!" });
    const toggle = screen.getByRole("switch", { name: "Reply choices" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    await userEvent.click(toggle);
    expect(screen.queryByRole("button", { name: "Hello!" })).not.toBeInTheDocument();
    await vi.waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/me$/),
        expect.objectContaining({ method: "PATCH", body: JSON.stringify({ replyChoicesOn: false }) }),
      ),
    );
  });

  it("with replyChoicesOn false, done asks for no choices", async () => {
    const fetchMock = stubApi({ replyChoicesOn: false });
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    await screen.findByText("Nice to meet you.");
    expect(choicesCalls(fetchMock)).toBe(0);
    expect(screen.getByRole("switch", { name: "Reply choices" })).toHaveAttribute("aria-checked", "false");
  });

  it("a click on a choice keeps the draft in the box, also when the send fails", async () => {
    stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    const choice = await screen.findByRole("button", { name: "Who are you?" });
    await userEvent.type(screen.getByRole("textbox", { name: "Message" }), "My draft");
    streamMock.mockRejectedValue(new ApiError(409, "chat_busy"));
    await userEvent.click(choice);
    expect(await screen.findByText("A reply is already on its way. Wait for it, then send again.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("My draft");
  });

  it("after a send that fails, the old choices do not show again", async () => {
    stubApi();
    replyWith("Nice to meet you.");
    withClient(<ChatView chatId="chat1" />);
    await send("Hi");
    await userEvent.click(await screen.findByRole("button", { name: "Who are you?" }));
    // The second send keeps the user message, but the model gives an error.
    streamMock.mockImplementation(async (_path, body, { onEvent }) => {
      onEvent({ type: "start", userMessage: message("u20", "user", (body as { content: string }).content, 20) });
      onEvent({ type: "error", error: "rate_limited", message: null });
    });
    await send("Still there?");
    expect(await screen.findByText("The AI service has too many requests.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hello!" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New choices" })).not.toBeInTheDocument();
  });
});
