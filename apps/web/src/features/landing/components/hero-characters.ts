import type { CharacterCard } from "@wanderer/shared";

/**
 * The characters for the hero row. A character with an avatar goes first, so the row shows portraits.
 * Inside each group the order of the API stays. A character with no avatar fills the row only when there are too few portraits.
 */
export function pickHeroCharacters(cards: CharacterCard[], count: number): CharacterCard[] {
  const withAvatar = cards.filter((card) => card.avatarUrl);
  const withoutAvatar = cards.filter((card) => !card.avatarUrl);
  return [...withAvatar, ...withoutAvatar].slice(0, count);
}
