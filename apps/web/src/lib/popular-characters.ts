import type { CharacterCard, CharacterListResponse } from "@wanderer/shared";
import { fileSrc } from "./api";
import { serverApiFetch } from "./server-api";

/**
 * A character with an avatar goes first, so a row shows portraits. Inside each group the order of the API stays.
 * A character with no avatar fills the row only when there are too few portraits.
 */
export function portraitsFirst(cards: CharacterCard[], count: number): CharacterCard[] {
  const withAvatar = cards.filter((card) => card.avatarUrl);
  const withoutAvatar = cards.filter((card) => !card.avatarUrl);
  return [...withAvatar, ...withoutAvatar].slice(0, count);
}

/** The most popular public characters, from the server. A page works without them, so an API error gives an empty list. */
export async function popularCharacters(count: number): Promise<CharacterCard[]> {
  try {
    const list = await serverApiFetch<CharacterListResponse>("/characters?sort=most_chats");
    return portraitsFirst(list.items, count);
  } catch {
    return [];
  }
}

/** The image addresses of the characters that have a portrait. */
export function portraitSrcs(cards: CharacterCard[]): string[] {
  return cards.flatMap((card) => (card.avatarUrl ? [fileSrc(card.avatarUrl)] : []));
}
