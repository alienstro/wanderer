import { Inject, Injectable, Logger } from "@nestjs/common";
import type OpenAI from "openai";
import { AI_CLIENT_FACTORY, type AiClientFactory } from "../ai/ai-client.js";
import { aiErrorLogFields } from "../ai/ai-errors.js";
import { ENV, type Env } from "../config/env.js";
import { OPENROUTER_CHAT_URL } from "../free-models/free-models.js";

export const CHECK_MODEL = "meta-llama/llama-guard-4-12b";
const PUBLISH_TIMEOUT_MS = 20_000;
const CHAT_TIMEOUT_MS = 10_000;
/** The Llama Guard categories for sexual crimes, child sexual exploitation and sexual content. */
const SEXUAL = /\bS(3|4|12)\b/;

type Messages = OpenAI.Chat.ChatCompletionMessageParam[];
/** "unknown" means that the safety model gave an error or no clear answer. */
export type Verdict = "ok" | "sexual" | "unknown";

/** Asks a safety model about text and pictures, whichever model or person wrote them (ADR 0009 and 0011). */
@Injectable()
export class SafetyService {
  private readonly logger = new Logger(SafetyService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(AI_CLIENT_FACTORY) private readonly clients: AiClientFactory,
  ) {}

  /** The verdict on the last message. With no OpenRouter key, the check is off and gives "ok". */
  async check(messages: Messages, timeout = PUBLISH_TIMEOUT_MS): Promise<Verdict> {
    const apiKey = this.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return "ok";
    }
    try {
      const answer = await this.clients
        .create({ endpoint: OPENROUTER_CHAT_URL, apiKey, model: CHECK_MODEL })
        .chat.completions.create(
          { model: CHECK_MODEL, messages, max_tokens: 20, temperature: 0 },
          { timeout, maxRetries: 1 },
        );
      const text = answer.choices[0]?.message.content?.trim() ?? "";
      if (text.startsWith("unsafe")) {
        return SEXUAL.test(text) ? "sexual" : "ok";
      }
      return text.startsWith("safe") ? "ok" : "unknown";
    } catch (error) {
      this.logger.warn({ msg: "The safety check failed", ...aiErrorLogFields(error) });
      return "unknown";
    }
  }

  /**
   * True when a text of a chat is sexual. An unknown verdict gives false, so a chat works when the safety model is
   * down. The content rule in the prompt still applies then (ADR 0011).
   */
  async isSexual(text: string, userMessage?: string): Promise<boolean> {
    const messages: Messages =
      userMessage === undefined
        ? [{ role: "user", content: text }]
        : [
            { role: "user", content: userMessage },
            { role: "assistant", content: text },
          ];
    return (await this.check(messages, CHAT_TIMEOUT_MS)) === "sexual";
  }
}
