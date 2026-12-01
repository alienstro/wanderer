import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { characterInputSchema } from "@wanderer/shared";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { STARTER_CHARACTERS, StarterCharactersService } from "../../src/characters/starter-characters.service.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { createTestApp } from "../support/app.js";

describe("StarterCharactersService", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let service: StarterCharactersService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    service = app.get(StarterCharactersService);
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it("has 24 valid fantasy characters, half men and half women, with unique titles and slugs", () => {
    expect(STARTER_CHARACTERS).toHaveLength(24);
    expect(new Set(STARTER_CHARACTERS.map((sample) => sample.title)).size).toBe(24);
    expect(new Set(STARTER_CHARACTERS.map((sample) => sample.slug)).size).toBe(24);
    expect(STARTER_CHARACTERS.filter((sample) => sample.gender === "female")).toHaveLength(12);
    for (const sample of STARTER_CHARACTERS) {
      expect(characterInputSchema.safeParse({ ...sample, publish: true }).success, sample.title).toBe(true);
      expect(sample.tags, sample.title).toContain("fantasy");
    }
  });

  it("has one image prompt in the manifest for each character", async () => {
    const manifest = JSON.parse(await readFile(new URL("../../starter-avatars/manifest.json", import.meta.url), "utf8")) as {
      characters: { slug: string; prompt: string }[];
    };
    expect(manifest.characters.map((row) => row.slug).sort()).toEqual(STARTER_CHARACTERS.map((sample) => sample.slug).sort());
    expect(manifest.characters.every((row) => row.prompt.length > 100)).toBe(true);
  });

  it("writes nothing in a dry run", async () => {
    const result = await service.seed({ dryRun: true });
    expect(result.created).toHaveLength(STARTER_CHARACTERS.length);
    expect(await prisma.character.count()).toBe(0);
    expect(await prisma.user.count()).toBe(0);
  });

  it("adds the characters once and skips them on a second run", async () => {
    const first = await service.seed({ dryRun: false });
    expect(first.created).toHaveLength(STARTER_CHARACTERS.length);
    const rows = await prisma.character.findMany({ include: { creator: true, openings: true, tags: true } });
    expect(rows).toHaveLength(STARTER_CHARACTERS.length);
    expect(rows.every((row) => row.status === "published" && row.creator.handle === "wanderer" && !row.isAdult)).toBe(true);
    expect(rows.every((row) => row.openings.length > 0 && row.tags.length > 0)).toBe(true);

    const second = await service.seed({ dryRun: false });
    expect(second.created).toHaveLength(0);
    expect(second.skipped).toHaveLength(STARTER_CHARACTERS.length);
    expect(await prisma.character.count()).toBe(STARTER_CHARACTERS.length);
    expect(await prisma.user.count()).toBe(1);
  });

  it("keeps a character that an admin edited", async () => {
    await service.seed({ dryRun: false });
    const title = STARTER_CHARACTERS[0]!.title;
    await prisma.character.updateMany({ where: { title }, data: { bio: "Edited." } });
    await service.seed({ dryRun: false });
    expect((await prisma.character.findFirstOrThrow({ where: { title } })).bio).toBe("Edited.");
  });

  it("adds a missing avatar on a re-run and does not add it twice", async () => {
    const dir = await mkdtemp(join(tmpdir(), "starter-avatars-"));
    const first = STARTER_CHARACTERS[0]!;
    const image = await sharp({ create: { width: 60, height: 80, channels: 3, background: "#456" } }).webp().toBuffer();
    await writeFile(join(dir, `${first.slug}.webp`), image);
    const avatarDir = pathToFileURL(`${dir}/`);

    const emptyDir = pathToFileURL(`${await mkdtemp(join(tmpdir(), "no-avatars-"))}/`);
    await service.seed({ dryRun: false, avatarDir: emptyDir });
    expect((await prisma.character.findFirstOrThrow({ where: { title: first.title } })).avatarFileId).toBeNull();

    const added = await service.seed({ dryRun: false, avatarDir });
    expect(added.created).toHaveLength(0);
    expect(added.avatarsAdded).toEqual([first.title]);
    const withAvatar = await prisma.character.findFirstOrThrow({ where: { title: first.title } });
    expect(withAvatar.avatarFileId).not.toBeNull();
    expect(await prisma.file.count()).toBe(1);

    const again = await service.seed({ dryRun: false, avatarDir });
    expect(again.avatarsAdded).toHaveLength(0);
    expect(await prisma.file.count()).toBe(1);
  });
});
