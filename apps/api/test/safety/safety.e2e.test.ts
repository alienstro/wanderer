import { Logger } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_CLIENT_FACTORY } from "../../src/ai/ai-client.js";
import { REFUSAL_TEXT } from "../../src/chats/prompt.js";
import { REPLY_TIMING } from "../../src/chats/reply.service.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { SCENE_IMAGE_CLIENT } from "../../src/scenes/runpod-client.js";
import { createTestApp } from "../support/app.js";
import { createCharacter } from "../support/characters.js";
import { listen, openStream, parseEvents, postStream, startChat } from "../support/chat-stream.js";
import { testEnv, WEB_ORIGIN } from "../support/env.js";
import { type FakeAiServer, startFakeAiServer, UnguardedAiClientFactory } from "../support/fake-ai-server.js";
import { resetEnergySettings, SERVER_KEY, useFreeModel } from "../support/free-models.js";
import { type TestUser, userWithSession } from "../support/users.js";

const SAFE = { pieces: ["\n\nsafe"] };
const SEXUAL = { pieces: ["\n\nunsafe\nS12"] };

describe("the safety model on each AI call", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fake: FakeAiServer;
  let user: TestUser;
  let chatId: string;
  let baseUrl: string;
  let images = 0;

  const send = async (content: string) => {
    const res = await postStream(app, user, `/chats/${chatId}/messages`, { content }).expect(200);
    return { body: res.body as string, last: parseEvents(res.body as string).at(-1) };
  };
  const post = (path: string) =>
    request(app.getHttpServer()).post(`/chats/${chatId}/${path}`).set("Cookie", user.cookie).set("Origin", WEB_ORIGIN).send({});
  const replies = () => prisma.message.findMany({ where: { chatId, position: { gt: 0 }, role: "assistant" } });
  const checked = () => JSON.stringify(fake.checks.requests.map((check) => check.body.messages));

  beforeAll(async () => {
    fake = await startFakeAiServer();
    app = await createTestApp({
      env: testEnv({ OPENROUTER_API_KEY: SERVER_KEY }),
      overrides: [
        { token: AI_CLIENT_FACTORY, useValue: new UnguardedAiClientFactory(fake.url) },
        { token: REPLY_TIMING, useValue: { firstPieceMs: 2_000, totalMs: 5_000, heartbeatMs: 1_000 } },
        {
          token: SCENE_IMAGE_CLIENT,
          useValue: {
            generate: () => {
              images++;
              return Promise.reject(new Error("no image in this test"));
            },
          },
        },
      ],
    });
    prisma = app.get(PrismaService);
    baseUrl = await listen(app);
  });

  beforeEach(async () => {
    fake.reset();
    images = 0;
    await prisma.user.deleteMany();
    await resetEnergySettings(prisma);
    user = await userWithSession(app, 1);
    const characterId = await createCharacter(app, user.cookie, { title: "Mara", openings: ["Hi!"] });
    chatId = await startChat(app, user, characterId);
    await useFreeModel(app);
    fake.reset();
  });

  afterAll(async () => {
    await app.close();
    await fake.close();
  });

  it("refuses a sexual message, and shows nothing of what the model wrote", async () => {
    fake.checks.next({ ...SEXUAL, firstDelayMs: 100 });
    fake.next({ pieces: ["Bad ", "text"] });
    const { body, last } = await send("a sexual message");
    expect(body).not.toContain("Bad ");
    expect(last).toMatchObject({ type: "done", message: { content: REFUSAL_TEXT } });
    expect((await replies()).map((reply) => reply.content)).toEqual([REFUSAL_TEXT]);
  });

  it("replaces a sexual reply to a normal message before it is saved", async () => {
    fake.checks.next(SAFE, SEXUAL);
    fake.next({ pieces: ["Bad ", "text"] });
    const { body, last } = await send("Hello");
    expect(body).not.toContain("Bad ");
    expect(last).toMatchObject({ type: "done", message: { content: REFUSAL_TEXT } });
    expect((await replies()).map((reply) => reply.content)).toEqual([REFUSAL_TEXT]);
    expect(checked()).toContain("Hello");
    expect(checked()).toContain("Bad text");
  });

  it("saves no reply when the user presses Stop during the check", async () => {
    fake.checks.next(SAFE, { ...SAFE, firstDelayMs: 400 });
    fake.next({ pieces: ["A full reply"] });
    await openStream(baseUrl, user, `/chats/${chatId}/messages`, { content: "Hi" }, 200);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(fake.checks.requests).toHaveLength(2);
    expect(await replies()).toEqual([]);
  });

  it("keeps a reply with violence, because the rule is only for sexual content", async () => {
    fake.checks.next(SAFE, { pieces: ["\n\nunsafe\nS1"] });
    fake.next({ pieces: ["The bandit falls."] });
    expect((await send("I attack")).last).toMatchObject({ type: "done", message: { content: "The bandit falls." } });
  });

  it("keeps the chat working when the safety model fails, and logs no chat text", async () => {
    const log = vi.spyOn(Logger.prototype, "warn");
    const body = { error: { message: "Bad input: my secret text" } };
    fake.checks.next(...Array.from({ length: 4 }, () => ({ status: 400, body })));
    fake.next({ pieces: ["Hello Robin."] });
    expect((await send("my secret text")).last).toMatchObject({ type: "done", message: { content: "Hello Robin." } });
    const logged = JSON.stringify(log.mock.calls);
    log.mockRestore();
    expect(logged).toContain("The safety check failed");
    expect(logged).not.toContain("my secret text");
  });

  it("asks for new reply choices when the first ones are sexual", async () => {
    await prisma.user.update({ where: { id: user.user.id }, data: { replyChoicesOn: true } });
    fake.checks.next(SEXUAL, SAFE);
    fake.next({ pieces: ['["bad", "bad", "bad"]'] }, { pieces: ['["a", "b", "c"]'] });
    const res = await post("choices");
    expect(res.body).toEqual({ choices: ["a", "b", "c"] });
  });

  it("gives no memory summary with sexual content", async () => {
    await send("Hello");
    fake.checks.next(SEXUAL);
    fake.next({ pieces: ["bad summary"] });
    const res = await post("memory/summarize").expect(502);
    expect(res.body).toEqual({ error: "summary_failed" });
  });

  it("makes no scene image from a sexual description", async () => {
    fake.checks.next(SEXUAL);
    fake.next({ pieces: ["bad scene"] });
    const res = await post("scenes").expect(502);
    expect(res.body).toEqual({ error: "scene_failed" });
    expect(images).toBe(0);
  });
});
