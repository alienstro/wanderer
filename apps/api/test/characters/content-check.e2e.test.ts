import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AI_CLIENT_FACTORY } from "../../src/ai/ai-client.js";
import { ENV } from "../../src/config/env.js";
import { FILE_STORAGE } from "../../src/files/file-storage.js";
import { FilesService } from "../../src/files/files.service.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { createTestApp } from "../support/app.js";
import { characterInput, postCharacter } from "../support/characters.js";
import { testEnv, WEB_ORIGIN } from "../support/env.js";
import { type FakeAiServer, startFakeAiServer, UnguardedAiClientFactory } from "../support/fake-ai-server.js";
import { SERVER_KEY } from "../support/free-models.js";
import { pngImage } from "../support/images.js";
import { MemoryStorage } from "../support/memory-storage.js";
import { type TestUser, userWithSession } from "../support/users.js";

describe("the content check of a public character", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fake: FakeAiServer;
  let owner: TestUser;

  const publish = (data: object = {}) =>
    postCharacter(app, owner.cookie, characterInput({ publish: true, isPublic: true, ...data }));
  const answer = (text: string) => fake.checks.next({ pieces: [text] });

  beforeAll(async () => {
    fake = await startFakeAiServer();
    app = await createTestApp({
      overrides: [
        { token: ENV, useValue: testEnv({ OPENROUTER_API_KEY: SERVER_KEY }) },
        { token: AI_CLIENT_FACTORY, useValue: new UnguardedAiClientFactory(fake.url) },
        { token: FILE_STORAGE, useValue: new MemoryStorage() },
      ],
    });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
    fake.reset();
    owner = await userWithSession(app, 1);
  });

  afterAll(async () => {
    await app.close();
    await fake.close();
  });

  it("publishes a safe character, and the check gets its text and its picture", async () => {
    const avatar = await app.get(FilesService).saveAvatar(owner.user.id, await pngImage(64, 64));
    answer("\n\nsafe");
    await publish({ personality: "Kind and brave.", avatarFileId: avatar.id }).expect(201);
    expect(fake.checks.requests).toHaveLength(1);
    const sent = JSON.stringify(fake.checks.requests[0]!.body);
    expect(sent).toContain("Kind and brave.");
    expect(sent).toContain("data:image/webp;base64,");
  });

  it.each(["S12", "S3", "S4", "S1,S12"])("refuses a character that the check marks %s, and saves nothing", async (category) => {
    answer(`\n\nunsafe\n${category}`);
    const res = await publish().expect(400);
    expect(res.body).toEqual({ error: "not_safe_for_work" });
    expect(await prisma.character.count()).toBe(0);
  });

  it("permits a story with violence, because the rule is only for sexual content", async () => {
    answer("\n\nunsafe\nS1");
    await publish().expect(201);
  });

  it("does not publish when the check gives no clear answer or an error", async () => {
    answer("I cannot say");
    expect((await publish().expect(503)).body).toEqual({ error: "content_check_failed" });
    fake.checks.next({ status: 500 }, { status: 500 });
    await publish().expect(503);
    expect(await prisma.character.count()).toBe(0);
  });

  it("does not check a draft or a private character", async () => {
    await publish({ publish: false }).expect(201);
    await publish({ title: "Private", isPublic: false }).expect(201);
    expect(fake.checks.requests).toHaveLength(0);
  });

  it("checks an edit of a public character, and keeps the old text when it refuses", async () => {
    answer("safe");
    const { body } = await publish({ bio: "A calm sailor." }).expect(201);
    answer("unsafe\nS12");
    await request(app.getHttpServer())
      .patch(`/characters/${body.id}`)
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", owner.cookie)
      .send({ bio: "New text." })
      .expect(400);
    expect((await prisma.character.findUniqueOrThrow({ where: { id: body.id } })).bio).toBe("A calm sailor.");
  });
});
