import type { AiErrorCode } from "@wanderer/shared";
import { ApiError } from "@/lib/api";

// The error texts of the chat page. They live apart from the page, so the page file stays short.

/** The next step for each AI error. "settings" adds a button that opens Settings. */
export const AI_ERROR_STEP: Record<AiErrorCode, { text: string; settings?: boolean }> = {
  no_model: { text: "Try again later." },
  invalid_key: { text: "The problem is in Wanderer, not in your message. Try again later." },
  model_not_found: { text: "Pick a different model in Settings.", settings: true },
  no_credit: { text: "The problem is in Wanderer, not in your message. Try again later." },
  usage_limit: { text: "Try again later, or pick a different model in Settings.", settings: true },
  rate_limited: { text: "Wait a minute, then try again." },
  timeout: { text: "Try again. If the problem continues, pick a different model in Settings.", settings: true },
  blocked_url: { text: "The problem is in Wanderer, not in your message. Try again later." },
  provider_unreachable: { text: "Try again later." },
  provider_error: { text: "This problem is usually short. Try again in a moment." },
  free_model_busy: { text: "Try again in a few minutes, or pick a different model in Settings.", settings: true },
};

/** The text for an error before the stream starts, such as a busy chat or a rate limit. */
export function sendErrorText(error: unknown): string {
  const code = error instanceof ApiError ? error.code : null;
  if (code === "chat_busy") {
    return "A reply is already on its way. Wait for it, then send again.";
  }
  if (error instanceof ApiError && error.status === 429) {
    return "You sent many messages in a short time. Wait a minute, then try again.";
  }
  return "The message did not send. Try again.";
}
