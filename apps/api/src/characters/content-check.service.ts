import { BadRequestException, Injectable, ServiceUnavailableException } from "@nestjs/common";
import type { CharacterInput } from "@wanderer/shared";
import type OpenAI from "openai";
import { FilesService } from "../files/files.service.js";
import { SafetyService } from "../safety/safety.service.js";

/** Keeps sexual content off the public pages (ADR 0009). */
@Injectable()
export class ContentCheckService {
  constructor(
    private readonly safety: SafetyService,
    private readonly files: FilesService,
  ) {}

  /** Throws when a character that goes public is not safe for work, or when the check gives no answer. */
  async assertSafe(input: CharacterInput, userId: string): Promise<void> {
    if (!input.publish || !input.isPublic) {
      return;
    }
    const verdict = await this.safety.check([{ role: "user", content: await this.content(input, userId) }]);
    if (verdict === "sexual") {
      throw new BadRequestException({ error: "not_safe_for_work" });
    }
    if (verdict === "unknown") {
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
}
