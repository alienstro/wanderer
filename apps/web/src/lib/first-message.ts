const key = (chatId: string) => `wanderer:first-message:${chatId}`;

/** Keeps the reply that a user typed outside the chat. The chat page sends it when it opens. */
export function keepFirstMessage(chatId: string, text: string): void {
  try {
    sessionStorage.setItem(key(chatId), text);
  } catch {
    // The browser blocks the storage. The chat then opens with an empty text box.
  }
}

/** Gives the kept reply one time, or null. A reload must not send it again. */
export function takeFirstMessage(chatId: string): string | null {
  try {
    const text = sessionStorage.getItem(key(chatId));
    sessionStorage.removeItem(key(chatId));
    return text;
  } catch {
    return null;
  }
}
