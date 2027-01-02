import { ConflictException, HttpException, Inject, Injectable, Logger } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { ChoicesResponse } from "@wanderer/shared";
import { AI_CLIENT_FACTORY, type AiClientFactory } from "../ai/ai-client.js";
import { aiErrorLogFields, toAiError } from "../ai/ai-errors.js";
import { AiChargeService } from "../energy/ai-charge.service.js";
import type { EnergySpend } from "../energy/energy.service.js";
import { sendAppEvent } from "../events/app-events.js";
import type { User } from "../generated/prisma/client.js";
import { FreeModelsService, type LoadedTarget } from "../free-models/free-models.service.js";
import { SafetyService } from "../safety/safety.service.js";
import { ChatsService, type ReplyContext } from "./chats.service.js";
import { buildChoicesPrompt, parseChoices, promptUser } from "./prompt.js";

const ATTEMPTS = 2;
const CHOICES_MAX_TOKENS = 400;
const CHOICES_TIMEOUT_MS = 30_000;

/** Makes three short replies in the user's voice with a second, short call to the same model. */
@Injectable()
export class ChoicesService {
  private readonly logger = new Logger(ChoicesService.name);

  constructor(
    private readonly chats: ChatsService,
    private readonly freeModels: FreeModelsService,
    private readonly emitter: EventEmitter2,
    private readonly charge: AiChargeService,
    private readonly safety: SafetyService,
    @Inject(AI_CLIENT_FACTORY) private readonly clients: AiClientFactory,
  ) {}

  /**
   * Tries one more time after a bad answer. Then it gives 502, and the web hides the choices. The
   * server checks the "Reply choices" switch, because the choices cost energy.
   */
  async make(user: User, chatId: string): Promise<ChoicesResponse> {
    const context = await this.chats.loadForReply(chatId, user);
    const loaded = await this.freeModels.loadTarget(user);
    if (!user.replyChoicesOn) {
      throw new ConflictException({ error: "choices_off" });
    }
    const spend = await this.charge.chargeText(user, loaded.free, "choices", context.chat.id);
    try {
      return await this.ask(user, context, loaded, spend);
    } catch (error) {
      await this.charge.refund(spend);
      throw error;
    }
  }

  private async ask(
    user: User,
    context: ReplyContext,
    loaded: LoadedTarget,
    spend: EnergySpend,
  ): Promise<ChoicesResponse> {
    const { chat, character, history } = context;
    const { contextTokens, free } = loaded;
    const target = this.charge.targetFor(loaded.target, free, spend);
    const messages = buildChoicesPrompt(
      {
        character,
        contextTokens,
        memory: chat.memory,
        ...promptUser(chat, user),
        history,
      },
      user.replyChoicesPrompt,
    );
    const client = this.clients.create(target);
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      let text: string;
      try {
        const completion = await client.chat.completions.create(
          { model: target.model, messages, max_tokens: CHOICES_MAX_TOKENS },
          { timeout: CHOICES_TIMEOUT_MS },
        );
        text = completion.choices[0]?.message.content ?? "";
      } catch (error) {
        this.logger.warn({ msg: "AI choices failed", ...aiErrorLogFields(error) });
        const code = await this.charge.callError(toAiError(error), user, free, spend);
        await sendAppEvent(this.emitter, "choices_failed", { userId: user.id, characterId: chat.characterId, reason: code });
        throw new HttpException({ error: code }, 502);
      }
      const choices = parseChoices(text);
      if (choices && !(await this.safety.isSexual(text))) {
        return { choices };
      }
    }
    await sendAppEvent(this.emitter, "choices_failed", { userId: user.id, characterId: chat.characterId, reason: "bad_choices" });
    throw new HttpException({ error: "choices_failed" }, 502);
  }
}
