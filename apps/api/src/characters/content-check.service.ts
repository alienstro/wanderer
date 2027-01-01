import { BadRequestException, Inject, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import type { CharacterInput } from "@wanderer/shared";
import type OpenAI from "openai";
import { AI_CLIENT_FACTORY, type AiClientFactory } from "../ai/ai-client.js";
import { ENV, type Env } from "../config/env.js";
import { FilesService } from "../files/files.service.js";
import { OPENROUTER_CHAT_URL } from "../free-models/free-models.js";

export const CHECK_MODEL = "meta-llama/llama-guard-4-12b";
const CHECK_TIMEOUT_MS = 20_000;
/** The Llama Guard categories for sexual crimes, child sexual exploitation and sexual content. */
const SEXUAL = /\bS(3|4|12)\b/;

/** Keeps sexual content off the public pages (ADR 0009). */
@Injectable()
export class ContentCheckService {
  private readonly logger = new Logger(ContentCheckService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(AI_CLIENT_FACTORY) private readonly clients: AiClientFactory,
    private readonly files: FilesService,
  ) {}

  /** Throws when a character that goes public is not safe for work, or when the check gives no answer. */
  async assertSafe(input: CharacterInput, userId: string): Promise<void> {
    const apiKey = this.env.OPENROUTER_API_KEY;
    if (!apiKey || !input.publish || !input.isPublic) {
      return;
    }
    const verdict = await this.ask(apiKey, await this.content(input, userId)).catch((error: unknown) => {
      this.logger.warn(`The content check failed: ${String(error)}`);
      return "";
    });
    if (verdict.startsWith("unsafe") && SEXUAL.test(verdict)) {
      throw new BadRequestException({ error: "not_safe_for_work" });
    }
    if (!verdict.startsWith("safe") && !verdict.startsWith("unsafe")) {
      throw new ServiceUnavailableException({ error: "content_check_failed" });
    }
  }

  private async content(input: CharacterInput, userId: string): Promise<OpenAI.Chat.ChatCompletionContentPart[]> {
    const { title, chatName, bio, personality, scenario, openings, exampleDialogs } = input;
    const text = [title, chatName, bio, personality, scenario, ...openings, exampleDialogs].filter(Boolean).join("\n");
    const avatar = input.avatarFileId ? await this.files.read(input.avatarFileId, userId) : null;
    return [
      { type: "text", text },
      ...(avatar
        ? [{ type: "image_url" as const, image_url: { url: `data:image/webp;base64,${avatar.data.toString("base64")}` } }]
        : []),
    ];
  }

  private async ask(apiKey: string, content: OpenAI.Chat.ChatCompletionContentPart[]): Promise<string> {
    const answer = await this.clients
      .create({ endpoint: OPENROUTER_CHAT_URL, apiKey, model: CHECK_MODEL })
      .chat.completions.create(
        { model: CHECK_MODEL, messages: [{ role: "user", content }], max_tokens: 20, temperature: 0 },
        { timeout: CHECK_TIMEOUT_MS, maxRetries: 1 },
      );
    return answer.choices[0]?.message.content?.trim() ?? "";
  }
}
