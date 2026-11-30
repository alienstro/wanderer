import type { TagSlug } from "@wanderer/shared";

/** One original character of the starter set. The text is safe for work (ADR 0005). */
export interface StarterCharacter {
  title: string;
  chatName: string;
  bio: string;
  personality: string;
  scenario: string;
  openings: string[];
  exampleDialogs: string;
  tags: TagSlug[];
}
