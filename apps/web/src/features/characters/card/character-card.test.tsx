import { render, screen } from "@testing-library/react";
import type { CharacterCard as Card } from "@wanderer/shared";
import { describe, expect, it } from "vitest";
import { CharacterCard } from "./character-card";

const card: Card = {
  id: "c1",
  title: "Mira Vale",
  chatName: "",
  avatarUrl: null,
  tags: [
    { slug: "sci-fi", label: "SciFi" },
    { slug: "mystery", label: "Mystery" },
    { slug: "noir", label: "Noir" },
    { slug: "horror", label: "Horror" },
  ],
  chatCount: 1234,
  likeCount: 0,
  creatorHandle: "tian",
  bioPreview: "", openingPreview: "",
};

describe("CharacterCard", () => {
  it("a card with no avatar shows the first letter of the title", () => {
    render(<CharacterCard card={card} />);
    expect(screen.getByText("M")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/characters/c1");
  });

  it("splits the title into the name and the role, and shows the first words of the opening", () => {
    const opening = '*Mira looks up.* "Hand me the wrench. Then we talk."';
    const { container } = render(<CharacterCard card={{ ...card, title: "Mira Vale, Ship Mechanic", avatarUrl: "/files/f1", openingPreview: opening }} />);
    expect(screen.getByText("Mira Vale")).toBeInTheDocument();
    expect(screen.getByText("Ship Mechanic")).toBeInTheDocument();
    expect(screen.getByText("“Hand me the wrench.”")).toBeInTheDocument();
    expect(container.querySelector("img")).toHaveAttribute("src", "/files/f1");
  });

  it("a character that says nothing in the opening shows the bio preview", () => {
    render(<CharacterCard card={{ ...card, bioPreview: "A ship mechanic who fixes old engines.", openingPreview: "*The door is open.*" }} />);
    expect(screen.getByText("A ship mechanic who fixes old engines.")).toBeInTheDocument();
  });

  it("a scene card shows the start of the opening, with the action in italics", () => {
    render(<CharacterCard wide card={{ ...card, openingPreview: "*Mira looks up.* Hand me the wrench." }} />);
    expect(screen.getByText("Mira looks up.").tagName).toBe("EM");
  });

  it("the creator sees the status and the counts", () => {
    render(<CharacterCard card={card} status="Private" />);
    expect(screen.getByText("Private")).toBeInTheDocument();
    expect(screen.getByText("1.2K chats, 0 likes")).toBeInTheDocument();
  });
});
