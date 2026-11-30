import type { NestExpressApplication } from "@nestjs/platform-express";
import { characterInputSchema, TAGS } from "@wanderer/shared";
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

  it("has 20 to 30 valid characters with unique titles that use each tag", () => {
    expect(STARTER_CHARACTERS.length).toBeGreaterThanOrEqual(20);
    expect(STARTER_CHARACTERS.length).toBeLessThanOrEqual(30);
    expect(new Set(STARTER_CHARACTERS.map((sample) => sample.title)).size).toBe(STARTER_CHARACTERS.length);
    for (const sample of STARTER_CHARACTERS) {
      expect(characterInputSchema.safeParse({ ...sample, publish: true }).success, sample.title).toBe(true);
    }
    const used = new Set(STARTER_CHARACTERS.flatMap((sample) => sample.tags));
    expect([...used].sort()).toEqual(TAGS.map((tag) => tag.slug).sort());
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
});
