/** The error codes for a failed call to the AI model. The text of each code is in AI_ERROR_TEXT. */
export const AI_ERROR_CODES = [
  "no_model",
  "invalid_key",
  "model_not_found",
  "no_credit",
  "usage_limit",
  "rate_limited",
  "timeout",
  "blocked_url",
  "provider_unreachable",
  "provider_error",
  "free_model_busy",
] as const;

export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export const AI_ERROR_TEXT: Record<AiErrorCode, string> = {
  no_model: "No AI model is available now.",
  invalid_key: "The AI service refused the API key.",
  model_not_found: "The AI service does not know this model.",
  no_credit: "The AI service account has no credit.",
  usage_limit: "The AI service account reached its usage limit.",
  rate_limited: "The AI service has too many requests.",
  timeout: "The AI service did not answer in time.",
  blocked_url: "The address of the AI service is not allowed.",
  provider_unreachable: "Wanderer cannot reach the AI service.",
  provider_error: "The AI service gave an error.",
  free_model_busy: "The free model is busy.",
};

export function isAiErrorCode(value: unknown): value is AiErrorCode {
  return typeof value === "string" && (AI_ERROR_CODES as readonly string[]).includes(value);
}
