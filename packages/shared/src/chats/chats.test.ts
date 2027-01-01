import { describe, expect, it } from "vitest";
import { createChatSchema, messageInputSchema } from "./chats.js";
import { AI_ERROR_CODES, AI_ERROR_TEXT } from "./ai-errors.js";

describe("messageInputSchema", () => {
  it('rejects "   " and an 8,001-character message', () => {
    expect(messageInputSchema.safeParse({ content: "   " }).success).toBe(false);
    expect(messageInputSchema.safeParse({ content: "a".repeat(8001) }).success).toBe(false);
    expect(messageInputSchema.parse({ content: " hi " }).content).toBe("hi");
  });
});

describe("createChatSchema", () => {
  it("rejects openingIndex 10", () => {
    const characterId = "6f0c1b8e-7a4d-4c2a-9a39-2a8f2f4b9d10";
    expect(createChatSchema.safeParse({ characterId, openingIndex: 10 }).success).toBe(false);
    expect(createChatSchema.safeParse({ characterId, openingIndex: 9 }).success).toBe(true);
  });
});

describe("AI_ERROR_TEXT", () => {
  it("has a text for each code", () => {
    for (const code of AI_ERROR_CODES) {
      expect(AI_ERROR_TEXT[code].length).toBeGreaterThan(0);
    }
  });
});
