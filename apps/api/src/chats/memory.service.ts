import { BadRequestException, HttpException, Inject, Injectable, Logger } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { estimateTokens, MEMORY_MAX, memoryDraftInputSchema, type MemoryDraftResponse } from "@wanderer/shared";
import { AI_CLIENT_FACTORY, type AiClientFactory } from "../ai/ai-client.js";
import { aiErrorLogFields, toAiError } from "../ai/ai-errors.js";
import { AiChargeService } from "../energy/ai-charge.service.js";
import { sendAppEvent } from "../events/app-events.js";
import type { Message, User } from "../generated/prisma/client.js";
import { FreeModelsService } from "../free-models/free-models.service.js";
import { SafetyService } from "../safety/safety.service.js";
import { ChatsService } from "./chats.service.js";
import { buildSummaryPrompt, promptUser, summaryInputTokens, windowStart } from "./prompt.js";

const SUMMARY_MAX_TOKENS = 800;
const SUMMARY_TIMEOUT_MS = 60_000;

/** The oldest messages up to the summary cap. The first message always goes in. */
function capSummaryInput(messages: Message[], cap: number): Message[] {
  const kept: Message[] = [];
  let total = 0;
  for (const message of messages) {
    total += estimateTokens(message.content);
    if (kept.length > 0 && total > cap) {
      break;
    }
    kept.push(message);
  }
  return kept;
}

/**
 * Writes a memory draft from the saved memory and the messages that no saved summary covers: the old messages first,
 * or the recent messages when no old message is new.
 */
@Injectable()
export class MemoryService {
  private readonly logger = new Logger(MemoryService.name);

  constructor(
    private readonly chats: ChatsService,
    private readonly freeModels: FreeModelsService,
    private readonly emitter: EventEmitter2,
    private readonly charge: AiChargeService,
    private readonly safety: SafetyService,
    @Inject(AI_CLIENT_FACTORY) private readonly clients: AiClientFactory,
  ) {}

  /**
   * Saves nothing. The user reads and edits the draft, then saves it with PATCH /chats/:id/memory. The body can
   * hold the unsaved text and marker of the panel. They replace the saved values for this draft only.
   */
  async draft(user: User, chatId: string, body: unknown): Promise<MemoryDraftResponse> {
    const parsed = memoryDraftInputSchema.safeParse(body ?? {});
    const { chat, character, history } = await this.chats.loadForReply(chatId, user);
    const lastPosition = history.at(-1)?.position ?? 0;
    if (!parsed.success || (parsed.data.throughPosition ?? 0) > lastPosition) {
      throw new BadRequestException({ error: "invalid_memory" });
    }
    const { target, contextTokens, free } = await this.freeModels.loadTarget(user);
    const memory = parsed.data.memory ?? chat.memory;
    const through = parsed.data.throughPosition === undefined ? chat.memoryThroughPosition : parsed.data.throughPosition;
    const input = { character, contextTokens, memory, ...promptUser(chat, user), history };
    const isNew = (message: (typeof history)[number]) => through === null || message.position > through;
    // The old messages come first, because the reply prompt no longer has them. When the whole chat still fits in
    // the history, the draft uses the recent messages, so a press on Summarize always has something to summarize.
    const oldUncovered = history.slice(0, windowStart(input, 0)).filter(isNew);
    const uncovered = oldUncovered.length > 0 ? oldUncovered : history.filter(isNew);
    const sent = capSummaryInput(uncovered, summaryInputTokens(input));
    const last = sent.at(-1);
    if (!last) {
      return { memory, throughPosition: through };
    }
    // Only a draft that calls the model costs energy. Each failure below gives the energy back.
    const spend = await this.charge.chargeText(user, free, "memory", chat.id);
    const call = this.charge.targetFor(target, free, spend);
    let text: string;
    try {
      const completion = await this.clients
        .create(call)
        .chat.completions.create(
          { model: call.model, messages: buildSummaryPrompt({ ...input, history: sent }), max_tokens: SUMMARY_MAX_TOKENS },
          { timeout: SUMMARY_TIMEOUT_MS },
        );
      text = completion.choices[0]?.message.content?.trim() ?? "";
    } catch (error) {
      this.logger.warn({ msg: "AI summary failed", ...aiErrorLogFields(error) });
      await this.charge.refund(spend);
      const code = await this.charge.callError(toAiError(error), user, free, spend);
      await sendAppEvent(this.emitter, "summary_failed", { userId: user.id, characterId: chat.characterId, reason: code });
      throw new HttpException({ error: code }, 502);
    }
    if (!text || (await this.safety.isSexual(text))) {
      await this.charge.refund(spend);
      await sendAppEvent(this.emitter, "summary_failed", { userId: user.id, characterId: chat.characterId, reason: text ? "sexual_summary" : "empty_summary" });
      throw new HttpException({ error: "summary_failed" }, 502);
    }
    return { memory: text.slice(0, MEMORY_MAX), throughPosition: last.position };
  }
}
