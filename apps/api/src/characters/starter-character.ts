import type { TagSlug } from "@wanderer/shared";

/** One original fantasy character of the starter set. The text is safe for work (ADR 0005). */
export interface StarterCharacter {
  /** Names the avatar file `apps/api/starter-avatars/<slug>.webp` and the prompt in `manifest.json`. */
  slug: string;
  gender: "female" | "male";
  title: string;
  chatName: string;
  bio: string;
  personality: string;
  scenario: string;
  openings: string[];
  exampleDialogs: string;
  tags: TagSlug[];
}
