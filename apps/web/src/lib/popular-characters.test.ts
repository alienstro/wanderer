import type { CharacterCard } from "@wanderer/shared";
import { describe, expect, it, vi } from "vitest";
import { portraitsFirst } from "./popular-characters";

function card(id: string, avatarUrl: string | null): CharacterCard {
  return { id, title: id, chatName: "", avatarUrl, tags: [], chatCount: 0, likeCount: 0, creatorHandle: "tian", bioPreview: "", openingPreview: "" };
}

vi.mock("./server-api", () => ({ serverApiFetch: vi.fn() }));

describe("portraitsFirst", () => {
  it("puts the characters with an avatar first and keeps the API order in each group", () => {
    const cards = [card("a", null), card("b", "/files/b"), card("c", null), card("d", "/files/d")];
    expect(portraitsFirst(cards, 4).map((c) => c.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("cuts the row at the count", () => {
    const cards = [card("a", "/files/a"), card("b", "/files/b"), card("c", "/files/c")];
    expect(portraitsFirst(cards, 2).map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("fills the row with characters that have no avatar when there are too few portraits", () => {
    expect(portraitsFirst([card("a", null), card("b", "/files/b")], 5).map((c) => c.id)).toEqual(["b", "a"]);
  });

  it("gives an empty row for no characters", () => {
    expect(portraitsFirst([], 5)).toEqual([]);
  });
});
