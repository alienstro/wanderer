import { HttpException, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { AiErrorCode } from "@wanderer/shared";
import type { AiTarget } from "../ai/ai-client.js";
import { paidId } from "../ai/openrouter-prices.js";
import { sendAppEvent } from "../events/app-events.js";
import { textEnergyPrice } from "../free-models/free-models.js";
import type { EnergySettings, FreeModel, User } from "../generated/prisma/client.js";
import { type EnergySpend, EnergyService, type SpendReason } from "./energy.service.js";
import { paidTotal } from "./spend-plan.js";

/** The errors of a free model call that come from the shared limits of the server key. */
const SHARED_LIMIT_ERRORS = new Set<AiErrorCode>(["rate_limited", "usage_limit", "no_credit"]);

/** The price in hundredths of a text action on a free model. */
function textPrice(action: Exclude<SpendReason, "scene">, free: FreeModel, settings: EnergySettings): number {
  switch (action) {
    case "reply":
      return textEnergyPrice(free, settings) ?? 0;
    case "choices":
      return settings.choicesPrice;
    case "memory":
      return settings.memoryPrice;
  }
}

/** The energy rules of the AI actions that use a server key. An own model of the user costs no energy. */
@Injectable()
export class AiChargeService {
  constructor(
    private readonly energy: EnergyService,
    private readonly emitter: EventEmitter2,
  ) {}

  /** Takes the price of a text action on a free model before the call. Null for an own model. */
  async chargeText(
    user: User,
    free: FreeModel | null,
    action: Exclude<SpendReason, "scene">,
    chatId: string,
  ): Promise<EnergySpend | null> {
    if (!free) {
      return null;
    }
    const settings = await this.energy.settings();
    const dailyAllowed = await this.dailyAllowed(user, settings);
    const price = textPrice(action, free, settings);
    return this.energy.spend(user.id, price, action, { chatId, freeModelId: free.id }, { dailyAllowed });
  }

  /**
   * True when a spend can use the daily balance and the free model. When the free model calls of all users today
   * reached the daily cap, only plan or pack energy can pay, and the call goes to the paid model. A user with no paid
   * energy then gets 503 free_model_busy. The cap is a little below the OpenRouter limit of the server key, so the
   * users get a clear message, not a provider error.
   */
  async dailyAllowed(user: User, settings: EnergySettings): Promise<boolean> {
    if ((await this.energy.freeRequestsToday()) < settings.freeDailyCap) {
      return true;
    }
    const { balance, planEnergy, packEnergy } = await this.energy.balance(user.id);
    if (paidTotal({ daily: balance, plan: planEnergy, pack: packEnergy }) > 0) {
      return false;
    }
    await sendAppEvent(this.emitter, "free_model_busy", { userId: user.id, reason: "cap" });
    throw new HttpException({ error: "free_model_busy" }, 503);
  }

  /** The target of a free model call: the paid version of the model when plan or pack energy paid. */
  targetFor(target: AiTarget, free: FreeModel | null, spend: EnergySpend | null): AiTarget {
    return free && spend?.paid ? { ...target, model: paidId(free.openrouterId) } : target;
  }

  /** Gives a spend back. It does nothing for an own model. */
  async refund(spend: EnergySpend | null): Promise<void> {
    if (spend) {
      await this.energy.refund(spend);
    }
  }

  /**
   * The error code of a failed call for the user. On a free model, a 429 or a usage limit comes from the shared
   * OpenRouter limit, so the user sees "free model is busy", and the admin overview counts an event. A call on the
   * paid model that plan or pack energy paid does not use the shared limit, so it keeps its own code.
   */
  async callError(code: AiErrorCode, user: User, free: FreeModel | null, spend: EnergySpend | null): Promise<AiErrorCode> {
    if (!free || spend?.paid || !SHARED_LIMIT_ERRORS.has(code)) {
      return code;
    }
    await sendAppEvent(this.emitter, "free_model_busy", { userId: user.id, reason: code });
    return "free_model_busy";
  }
}
