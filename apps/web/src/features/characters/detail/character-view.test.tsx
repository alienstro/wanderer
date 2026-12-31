import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CharacterDetail } from "@wanderer/shared";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CharacterPage } from "./character-page";
import { CharacterView } from "./character-view";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }), usePathname: () => "/characters/c1" }));

const detail: CharacterDetail = {
  id: "c1",
  title: "Mira Vale",
  chatName: "Mira",
  avatarUrl: null,
  tags: [{ slug: "sci-fi", label: "SciFi" }],
  chatCount: 3,
  likeCount: 0,
  creatorHandle: "tian",
  bioPreview: "A ship mechanic.", openingPreview: "",
  bio: "A **ship** mechanic.",
  commentCount: 7,
  status: "published",
  isPublic: true,
  definitionVisible: true,
  openings: ["The engine coughs.", "The lights go out."],
  definition: { personality: "Calm and dry.", scenario: "A cargo ship.", exampleDialogs: "" },
  isOwner: false,
  likedByMe: false,
  createdAt: "2026-10-21T00:00:00.000Z",
};

const me = { id: "u1", name: "Tian", email: "t@example.com", pictureUrl: null, handle: "tian", role: "user", suggestedHandle: null };

type Route = (url: string, init?: RequestInit) => Response | undefined;

function stubFetch(route: Route) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => route(url, init) ?? Response.json({ error: "not_found" }, { status: 404 }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function withClient(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("character page", () => {
  beforeEach(() => {
    push.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("the view shows the name, the role, @creator, the bio, the tags, the counts, and all sections at the same time", () => {
    stubFetch(() => undefined);
    withClient(<CharacterView detail={{ ...detail, title: "Mira Vale, Ship Mechanic", likeCount: 1 }} />);
    expect(screen.getByRole("heading", { level: 1, name: "Mira Vale" })).toBeInTheDocument();
    expect(screen.getByText("Ship Mechanic")).toBeInTheDocument();
    expect(screen.getByText("@tian")).toBeInTheDocument();
    expect(screen.getByText("ship").tagName).toBe("STRONG");
    expect(screen.getByText("SciFi")).toBeInTheDocument();
    expect(screen.getByText("3 chats, 1 like")).toBeInTheDocument();
    expect(screen.getByText(/Calm and dry\./)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Comments" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Your chats" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share this character" })).toBeInTheDocument();
  });

  it("the view shows the start of the first opening, and no box when there is no opening text", () => {
    stubFetch(() => undefined);
    const { unmount } = withClient(<CharacterView detail={{ ...detail, openingPreview: "*The engine coughs.* Hand me the wrench." }} />);
    expect(screen.getByRole("heading", { name: "How the story opens" })).toBeInTheDocument();
    expect(screen.getByText("The engine coughs.").tagName).toBe("EM");
    expect(screen.queryByText("The lights go out.")).not.toBeInTheDocument();
    unmount();

    withClient(<CharacterView detail={detail} />);
    expect(screen.queryByRole("heading", { name: "How the story opens" })).not.toBeInTheDocument();
  });

  it("a long bio shows the preview on the stage and the full text in About", () => {
    stubFetch(() => undefined);
    withClient(<CharacterView detail={{ ...detail, bio: `${"word ".repeat(100)}end` }} />);
    expect(screen.getByText("A ship mechanic.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "About Mira Vale" })).toHaveTextContent(/word end$/);
  });

  it('definition null shows "The creator keeps the definition of this character hidden."', () => {
    stubFetch(() => undefined);
    withClient(<CharacterView detail={{ ...detail, definitionVisible: false, definition: null }} />);
    expect(screen.getByText("The creator keeps the definition of this character hidden.")).toBeInTheDocument();
  });

  it("a logged-in user who is not the creator sees Report, and the owner and a visitor do not", async () => {
    stubFetch((url) => {
      if (url.endsWith("/me")) return Response.json(me);
      if (url.endsWith("/characters/c1")) return Response.json(detail);
      return undefined;
    });
    const { unmount } = withClient(<CharacterPage id="c1" initial={detail} initialError={null} />);
    expect(await screen.findByRole("button", { name: "Report" })).toBeInTheDocument();
    unmount();

    stubFetch((url) => {
      if (url.endsWith("/me")) return Response.json(me);
      if (url.endsWith("/characters/c1")) return Response.json({ ...detail, isOwner: true });
      return undefined;
    });
    const owner = withClient(<CharacterPage id="c1" initial={detail} initialError={null} />);
    expect(await screen.findByRole("complementary", { name: "Character settings" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Report" })).not.toBeInTheDocument();
    owner.unmount();

    stubFetch((url) => (url.endsWith("/me") ? Response.json({ error: "unauthorized" }, { status: 401 }) : undefined));
    withClient(<CharacterPage id="c1" initial={detail} initialError={null} />);
    expect(await screen.findByRole("heading", { name: "Mira Vale" })).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Report" })).not.toBeInTheDocument());
  });

  it("the owner panel shows only for the owner, and the Public switch sends PATCH { isPublic: false }", async () => {
    const owned = { ...detail, isOwner: true };
    const fetchMock = stubFetch((url, init) => {
      if (url.endsWith("/me")) return Response.json(me);
      if (url.endsWith("/characters/c1") && init?.method === "PATCH") return Response.json({ ...owned, isPublic: false });
      if (url.endsWith("/characters/c1")) return Response.json(owned);
      return undefined;
    });

    withClient(<CharacterPage id="c1" initial={detail} initialError={null} />);
    expect(screen.queryByRole("complementary", { name: "Character settings" })).not.toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Everyone can see this character" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /Public/ }));

    await vi.waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringMatching(/\/characters\/c1$/),
        expect.objectContaining({ method: "PATCH", body: JSON.stringify({ isPublic: false }) }),
      ),
    );
    expect(await screen.findByRole("heading", { name: "Only you see this character" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Public/ })).not.toBeChecked();
  });

  it("Delete asks first, Cancel keeps the character, and the second Delete sends DELETE and goes to /my-characters", async () => {
    const owned = { ...detail, isOwner: true };
    const fetchMock = stubFetch((url, init) => {
      if (url.endsWith("/me")) return Response.json(me);
      if (url.endsWith("/characters/c1") && init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.endsWith("/characters/c1")) return Response.json(owned);
      return undefined;
    });
    withClient(<CharacterPage id="c1" initial={detail} initialError={null} />);

    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(screen.getByRole("heading", { name: "Delete Mira Vale?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("heading", { name: "Delete Mira Vale?" })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ method: "DELETE" }));

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/my-characters"));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/characters\/c1$/), expect.objectContaining({ method: "DELETE" }));
  });
});
