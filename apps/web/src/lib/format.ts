const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** The status label that the creator sees: Draft, Hidden, Private, or Published. */
export function statusLabel(card: { status: "draft" | "published" | "hidden"; isPublic: boolean }): string {
  if (card.status === "draft") return "Draft";
  if (card.status === "hidden") return "Hidden";
  return card.isPublic ? "Published" : "Private";
}

/** "1", "12", "1.2K". */
export function compactCount(count: number): string {
  return compact.format(count);
}

/** "1 chat", "12 chats", "1.2K chats". */
export function chatsLabel(count: number): string {
  return `${compact.format(count)} ${count === 1 ? "chat" : "chats"}`;
}

/** "1 like", "12 likes", "1.2K likes". */
export function likesLabel(count: number): string {
  return `${compact.format(count)} ${count === 1 ? "like" : "likes"}`;
}

/** "1 comment", "12 comments", "1.2K comments". */
export function commentsLabel(count: number): string {
  return `${compact.format(count)} ${count === 1 ? "comment" : "comments"}`;
}

/** "1 message", "12 messages", "1.2K messages". */
export function messagesLabel(count: number): string {
  return `${compact.format(count)} ${count === 1 ? "message" : "messages"}`;
}

/** The two parts of a title such as "Lucan Dray, Crypt Warden". A title with no comma has no role. */
export function nameAndRole(title: string): { name: string; role: string } {
  const at = title.indexOf(", ");
  return at > 0 ? { name: title.slice(0, at), role: title.slice(at + 2) } : { name: title, role: "" };
}

/** The first sentence that the character says in an opening, with its quote marks. Empty when nobody speaks. */
export function firstWords(opening: string): string {
  const speech = /["“]([^"”]+)["”]?/.exec(opening)?.[1]?.trim() ?? "";
  const sentence = /^.*?[.!?…](?=\s|$)/.exec(speech)?.[0] ?? speech;
  return sentence && `“${sentence}”`;
}
