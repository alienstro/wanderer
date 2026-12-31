import { describe, expect, it } from "vitest";
import { firstWords, nameAndRole } from "./format";

describe("nameAndRole", () => {
  it("splits a title at the first comma", () => {
    expect(nameAndRole("Oren, Baker, Spy")).toEqual({ name: "Oren", role: "Baker, Spy" });
    expect(nameAndRole("Isekai RPG")).toEqual({ name: "Isekai RPG", role: "" });
  });
});

describe("firstWords", () => {
  it("gives the first sentence of the speech, for straight and curly quotes", () => {
    expect(firstWords('*He nods.* "Visitors are rare. Tell me why."')).toBe("“Visitors are rare.”");
    expect(firstWords("*She waves.* “Eat first, talk later”")).toBe("“Eat first, talk later”");
  });

  it("a speech that the preview cut keeps its text, and an opening with no speech gives nothing", () => {
    expect(firstWords('"You are late and the…')).toBe("“You are late and the…”");
    expect(firstWords("*The door is open.*")).toBe("");
  });
});
