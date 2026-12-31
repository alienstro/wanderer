"use client";

import { useEffect, useEffectEvent } from "react";
import { takeFirstMessage } from "@/lib/first-message";

/** Gives the reply that the user typed on Discover one time, when the chat is `ready`. */
export function useFirstMessage(chatId: string, ready: boolean, onMessage: (text: string) => void) {
  const give = useEffectEvent(() => {
    const text = takeFirstMessage(chatId);
    if (text) {
      onMessage(text);
    }
  });
  useEffect(() => {
    if (ready) {
      give();
    }
  }, [ready]);
}
