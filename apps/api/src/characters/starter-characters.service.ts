import { readFile } from "node:fs/promises";
import { Injectable } from "@nestjs/common";
import { AuthService } from "../auth/auth.service.js";
import { FilesService } from "../files/files.service.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { STARTER_CHARACTERS_A } from "./starter-characters-a.js";
import { STARTER_CHARACTERS_ANIME } from "./starter-characters-anime.js";
import { STARTER_CHARACTERS_B } from "./starter-characters-b.js";
import { STARTER_CHARACTERS_PHOTO } from "./starter-characters-photo.js";
import { STARTER_CHARACTERS_STYLES } from "./starter-characters-styles.js";

export const STARTER_CHARACTERS = [
  ...STARTER_CHARACTERS_A,
  ...STARTER_CHARACTERS_B,
  // Discover shows the newest first, so the mix puts each style on the first page. The three lists have equal length.
  ...STARTER_CHARACTERS_ANIME.flatMap((sample, i) => [sample, STARTER_CHARACTERS_PHOTO[i]!, STARTER_CHARACTERS_STYLES[i]!]),
];

/** The system account that owns the starter characters. Nobody can sign in as this account. */
const STARTER_ACCOUNT = {
  email: "starter-characters@wanderer.invalid",
  googleSub: "system:starter-characters",
  name: "Wanderer",
  handle: "wanderer",
} as const;

/** The folder with one `<slug>.webp` file for each character. It is the same path from `src` and from `dist`. */
const AVATAR_DIR = new URL("../../starter-avatars/", import.meta.url);

export interface StarterCharacterResult {
  created: string[];
  skipped: string[];
  /** The characters that get an avatar in this run. A new character or an old one with no avatar. */
  avatarsAdded: string[];
}

@Injectable()
export class StarterCharactersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly files: FilesService,
  ) {}

  /**
   * Adds the starter characters that do not exist yet. The key is the creator and the title,
   * so a second run adds nothing and does not change a character that an admin edited.
   * The one exception is a missing avatar: the run adds the file when the character has none.
   * A dry run writes nothing, not even the account.
   */
  async seed(options: { dryRun: boolean; avatarDir?: URL }): Promise<StarterCharacterResult> {
    const result: StarterCharacterResult = { created: [], skipped: [], avatarsAdded: [] };
    const account = options.dryRun
      ? await this.prisma.user.findUnique({ where: { googleSub: STARTER_ACCOUNT.googleSub } })
      : await this.auth.ensureSystemUser(STARTER_ACCOUNT);
    const existing = account
      ? await this.prisma.character.findMany({ where: { creatorId: account.id }, select: { id: true, title: true, avatarFileId: true } })
      : [];
    const known = new Map(existing.map((row) => [row.title, row]));
    for (const sample of STARTER_CHARACTERS) {
      const row = known.get(sample.title);
      const image = row?.avatarFileId ? null : await this.readAvatar(options.avatarDir ?? AVATAR_DIR, sample.slug);
      if (image) {
        result.avatarsAdded.push(sample.title);
      }
      if (row) {
        result.skipped.push(sample.title);
      } else {
        result.created.push(sample.title);
      }
      if (options.dryRun || !account) {
        continue;
      }
      const avatarFileId = image ? (await this.files.saveAvatar(account.id, image)).id : undefined;
      if (row) {
        if (avatarFileId) {
          await this.prisma.character.update({ where: { id: row.id }, data: { avatarFileId } });
        }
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
          avatarFileId,
          openings: { create: sample.openings.map((text, position) => ({ position, text })) },
          tags: { create: sample.tags.map((tagSlug) => ({ tagSlug })) },
        },
      });
    }
    return result;
  }

  /** Returns the image bytes, or null when the file does not exist yet. */
  private async readAvatar(dir: URL, slug: string): Promise<Buffer | null> {
    try {
      return await readFile(new URL(`${slug}.webp`, dir));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        return null;
      }
      throw error;
    }
  }
}
