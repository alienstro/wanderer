import { ConflictException, Injectable } from "@nestjs/common";
import { type MeResponse, suggestHandle, type UpdateMeRequest } from "@wanderer/shared";
import { BillingService } from "../billing/billing.service.js";
import { deleteCommentsOf } from "../comments/comments.service.js";
import { Prisma, type User } from "../generated/prisma/client.js";
import { FilesService } from "../files/files.service.js";
import { PrismaService } from "../prisma/prisma.service.js";

export function toMeResponse(user: User): MeResponse {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    pictureUrl: user.pictureUrl,
    handle: user.handle,
    role: user.role,
    replyChoicesOn: user.replyChoicesOn,
    replyChoicesPrompt: user.replyChoicesPrompt,
    suggestedHandle: user.handle === null ? suggestHandle(user.email) : null,
  };
}

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly billing: BillingService,
  ) {}

  /**
   * Deletes the account. The cascades remove the characters, chats, comments, proxies, sessions, and file rows.
   * The comments first leave the comment counts. Reports by the user and about their characters stay without
   * the link. The paid plan ends first, so nobody pays for a deleted account. The file bytes go last.
   */
  async remove(user: User): Promise<void> {
    await this.billing.cancelPlans(user.id);
    const paths = await this.files.pathsOf(user.id);
    await this.prisma.$transaction(async (tx) => {
      await deleteCommentsOf(tx, user.id);
      await tx.user.delete({ where: { id: user.id } });
    });
    await this.files.removeBytes(paths);
  }

  /** Picks a free model. The next reply uses it. */
  setFreeModel(userId: string, freeModelId: string): Promise<User> {
    return this.prisma.user.update({ where: { id: userId }, data: { freeModelId } });
  }

  /**
   * Saves the handle, the "Reply choices" switch, and the reply choices instructions.
   * The unique index decides a race between two users, so a taken handle gives 409, not 500.
   */
  async update(current: User, request: UpdateMeRequest): Promise<MeResponse> {
    try {
      const user = await this.prisma.user.update({
        where: { id: current.id },
        data: {
          handle: request.handle,
          replyChoicesOn: request.replyChoicesOn,
          replyChoicesPrompt: request.replyChoicesPrompt,
        },
      });
      return toMeResponse(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException({ error: "handle_taken" });
      }
      throw error;
    }
  }
}
