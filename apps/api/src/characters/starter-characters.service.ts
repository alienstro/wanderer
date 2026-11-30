import { Injectable } from "@nestjs/common";
import { AuthService } from "../auth/auth.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { STARTER_CHARACTERS_A } from "./starter-characters-a.js";
import { STARTER_CHARACTERS_B } from "./starter-characters-b.js";

export const STARTER_CHARACTERS = [...STARTER_CHARACTERS_A, ...STARTER_CHARACTERS_B];

/** The system account that owns the starter characters. Nobody can sign in as this account. */
const STARTER_ACCOUNT = {
  email: "starter-characters@wanderer.invalid",
  googleSub: "system:starter-characters",
  name: "Wanderer",
  handle: "wanderer",
} as const;

export interface StarterCharacterResult {
  created: string[];
  skipped: string[];
}

@Injectable()
export class StarterCharactersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  /**
   * Adds the starter characters that do not exist yet. The key is the creator and the title,
   * so a second run adds nothing and does not change a character that an admin edited.
   * A dry run writes nothing, not even the account.
   */
  async seed(options: { dryRun: boolean }): Promise<StarterCharacterResult> {
    const result: StarterCharacterResult = { created: [], skipped: [] };
    const account = options.dryRun
      ? await this.prisma.user.findUnique({ where: { googleSub: STARTER_ACCOUNT.googleSub } })
      : await this.auth.ensureSystemUser(STARTER_ACCOUNT);
    const existing = account
      ? await this.prisma.character.findMany({ where: { creatorId: account.id }, select: { title: true } })
      : [];
    const known = new Set(existing.map((row) => row.title));
    for (const sample of STARTER_CHARACTERS) {
      if (known.has(sample.title)) {
        result.skipped.push(sample.title);
        continue;
      }
      result.created.push(sample.title);
      if (options.dryRun || !account) {
        continue;
      }
      await this.prisma.character.create({
        data: {
          creatorId: account.id,
          title: sample.title,
          chatName: sample.chatName,
          bio: sample.bio,
          personality: sample.personality,
          scenario: sample.scenario,
          exampleDialogs: sample.exampleDialogs,
          status: "published",
          openings: { create: sample.openings.map((text, position) => ({ position, text })) },
          tags: { create: sample.tags.map((tagSlug) => ({ tagSlug })) },
        },
      });
    }
    return result;
  }
}
