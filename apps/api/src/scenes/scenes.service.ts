import { ConflictException, HttpException, Inject, Injectable, Logger } from "@nestjs/common";
import type { SceneModelKey, SceneView } from "@wanderer/shared";
import { AI_CLIENT_FACTORY, type AiClientFactory } from "../ai/ai-client.js";
import { aiErrorLogFields, toAiError } from "../ai/ai-errors.js";
import { ChatsService, type ReplyContext, toSceneView } from "../chats/chats.service.js";
import { buildScenePrompt, cleanScenePrompt, promptUser } from "../chats/prompt.js";
import { AiChargeService } from "../energy/ai-charge.service.js";
import { type EnergySpend, EnergyService } from "../energy/energy.service.js";
import { FilesService } from "../files/files.service.js";
import { InvalidImageError } from "../files/image.js";
import type { User } from "../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { SafetyService } from "../safety/safety.service.js";
import { FreeModelsService, type LoadedTarget } from "../free-models/free-models.service.js";
import { SCENE_IMAGE_CLIENT, type SceneImageClient, SceneImageError, type SceneImageRequest } from "./runpod-client.js";
import { sceneEnergyPrice } from "./scene-models.js";
const PROMPT_MAX_TOKENS = 300;
const PROMPT_TIMEOUT_MS = 30_000;
const BASE_NEGATIVE = "text, watermark, blurry";
const SAFE_SUFFIX = "Safe for work, everyone fully clothed.";
const SAFE_NEGATIVE = "nudity, nsfw, sexual content, gore";

/** The request for the image model. Each scene asks for a safe image. */
export function sceneImageRequest(model: SceneModelKey, prompt: string): SceneImageRequest {
  return { model, prompt: `${prompt} ${SAFE_SUFFIX}`, negativePrompt: `${BASE_NEGATIVE}, ${SAFE_NEGATIVE}` };
}

/**
 * Makes one scene image of a chat: the active model writes the image prompt from the latest messages, then
 * RunPod draws it. Only a click on "Generate scene" calls this service. The image uses the server RunPod key, so
 * each scene costs energy, also for a user with an own text model. One price covers the prompt and the image.
 */
@Injectable()
export class ScenesService {
  private readonly logger = new Logger(ScenesService.name);
  /** The IDs of the users with a running job. The API runs as one container, so memory is enough. */
  private readonly running = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly chats: ChatsService,
    private readonly freeModels: FreeModelsService,
    private readonly files: FilesService,
    private readonly energy: EnergyService,
    private readonly charge: AiChargeService,
    private readonly safety: SafetyService,
    @Inject(AI_CLIENT_FACTORY) private readonly clients: AiClientFactory,
    @Inject(SCENE_IMAGE_CLIENT) private readonly images: SceneImageClient,
  ) {}

  async generate(user: User, chatId: string): Promise<SceneView> {
    if (this.running.has(user.id)) {
      throw new ConflictException({ error: "scene_busy" });
    }
    this.running.add(user.id);
    try {
      return await this.make(user, chatId);
    } finally {
      this.running.delete(user.id);
    }
  }

  private async make(user: User, chatId: string): Promise<SceneView> {
    const context = await this.chats.loadForReply(chatId, user);
    const loaded = await this.freeModels.loadTarget(user);
    const settings = await this.energy.settings();
    const sceneModel = await this.prisma.sceneModel.findUniqueOrThrow({ where: { key: settings.sceneModelKey } });
    // The scene prompt calls the text model, so it has the same cap rule as a reply.
    const dailyAllowed = await this.charge.dailyAllowed(user, settings);
    const spend = await this.energy.spend(
      user.id,
      sceneEnergyPrice(sceneModel, settings),
      "scene",
      { chatId: context.chat.id, freeModelId: loaded.free.id },
      { dailyAllowed },
    );
    try {
      return await this.draw(user, context, loaded, sceneModel.key as SceneModelKey, spend);
    } catch (error) {
      await this.energy.refund(spend);
      throw error;
    }
  }

  private async draw(
    user: User,
    context: ReplyContext,
    loaded: LoadedTarget,
    model: SceneModelKey,
    spend: EnergySpend,
  ): Promise<SceneView> {
    const { chat, history } = context;
    const prompt = await this.writePrompt(user, context, loaded, spend);
    const image = await this.images.generate(sceneImageRequest(model, prompt)).catch((error: unknown) => {
      if (error instanceof SceneImageError) {
        this.logger.warn(`The scene image failed: ${error.message}`);
        throw new HttpException({ error: error.code }, error.code === "scene_timeout" ? 504 : 502);
      }
      throw error;
    });
    const file = await this.files.saveScene(user.id, image).catch((error: unknown) => {
      if (error instanceof InvalidImageError) {
        this.logger.warn(`RunPod gave a broken image: ${error.message}`);
        throw new HttpException({ error: "scene_failed" }, 502);
      }
      throw error;
    });
    const row = await this.prisma.sceneImage.create({
      data: { userId: user.id, chatId: chat.id, fileId: file.id, afterPosition: history.at(-1)?.position ?? 0 },
    });
    return toSceneView(row);
  }

  /** One short call to the text model that describes the scene for the image model. */
  private async writePrompt(user: User, chat: ReplyContext, loaded: LoadedTarget, spend: EnergySpend): Promise<string> {
    const { contextTokens, free } = loaded;
    const target = this.charge.targetFor(loaded.target, free, spend);
    const { character, history } = chat;
    const messages = buildScenePrompt(
      { character, contextTokens, memory: chat.chat.memory, ...promptUser(chat.chat, user), history },
    );
    let text: string;
    try {
      const completion = await this.clients
        .create(target)
        .chat.completions.create(
          { model: target.model, messages, max_tokens: PROMPT_MAX_TOKENS },
          { timeout: PROMPT_TIMEOUT_MS },
        );
      text = completion.choices[0]?.message.content ?? "";
    } catch (error) {
      this.logger.warn({ msg: "AI scene prompt failed", ...aiErrorLogFields(error) });
      throw new HttpException({ error: await this.charge.callError(toAiError(error), user, free, spend) }, 502);
    }
    const prompt = cleanScenePrompt(text);
    if (!prompt || (await this.safety.isSexual(prompt))) {
      throw new HttpException({ error: "scene_failed" }, 502);
    }
    return prompt;
  }
}
