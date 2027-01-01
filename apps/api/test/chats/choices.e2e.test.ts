import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AI_CLIENT_FACTORY } from "../../src/ai/ai-client.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { createTestApp } from "../support/app.js";
import { createCharacter } from "../support/characters.js";
import { parseEvents, postStream, startChat } from "../support/chat-stream.js";
import { testEnv, WEB_ORIGIN } from "../support/env.js";
import { type FakeAiServer, startFakeAiServer, UnguardedAiClientFactory } from "../support/fake-ai-server.js";
import { SERVER_KEY, useFreeModel } from "../support/free-models.js";
import { type TestUser, userWithSession } from "../support/users.js";

const THREE = '["Yes", "No", "Maybe"]';

describe("reply choices", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let fake: FakeAiServer;
  let user: TestUser;
  let chatId: string;

  const choices = (owner = user) =>
    request(app.getHttpServer()).post(`/chats/${chatId}/choices`).set("Origin", WEB_ORIGIN).set("Cookie", owner.cookie);

  beforeAll(async () => {
    fake = await startFakeAiServer();
    app = await createTestApp({ env: testEnv({ OPENROUTER_API_KEY: SERVER_KEY }), overrides: [{ token: AI_CLIENT_FACTORY, useValue: new UnguardedAiClientFactory(fake.url) }] });
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
    user = await userWithSession(app, 1);
    chatId = await startChat(app, user, await createCharacter(app, user.cookie));
    await useFreeModel(app);
  });

  afterAll(async () => {
    await app.close();
    await fake.close();
  });

  it("a JSON array of three strings gives the three choices", async () => {
    fake.next({ pieces: [THREE] });
    const res = await choices().expect(200);
    expect(res.body).toEqual({ choices: ["Yes", "No", "Maybe"] });
    const sent = fake.requests.at(-1)!.body;
    expect(sent.stream).toBeFalsy();
    expect(sent.max_tokens).toBe(400);
    expect(sent.messages?.at(-1)?.content).toContain("Write three short replies that User 1 could say next");
  });

  it("the prompt keeps only the newest history that fits in the limit", async () => {
    // Twenty messages of about 1,000 tokens each, and the limit is 16,000 tokens.
    await prisma.message.createMany({
      data: Array.from({ length: 20 }, (_, index) => ({
        chatId,
        role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
        content: `m${index + 1} ${"x".repeat(3_990)}`,
        position: index + 1,
      })),
    });
    fake.next({ pieces: [THREE] });
    await choices().expect(200);
    const sent = fake.requests.at(-1)!.body.messages!;
    const contents = sent.map((message) => message.content);
    expect(contents.some((content) => content.startsWith("m1 "))).toBe(false);
    // The last message is the choices instruction.
    expect(contents.at(-2)?.startsWith("m20 ")).toBe(true);
  });

  it("prose, then a fenced array, gives the choices after one more try", async () => {
    fake.next({ pieces: ["Sure! Here are some ideas."] }, { pieces: ["```json\n", THREE, "\n```"] });
    const res = await choices().expect(200);
    expect(res.body.choices).toHaveLength(3);
  });

  it("two items two times gives 502 choices_failed, and the fake server got two requests", async () => {
    const count = fake.requests.length;
    fake.next({ pieces: ['["a", "b"]'] }, { pieces: ['["a", "b"]'] });
    const res = await choices().expect(502);
    expect(res.body).toEqual({ error: "choices_failed" });
    expect(fake.requests.length - count).toBe(2);
  });

  it("a send after choices_failed still works", async () => {
    fake.next({ pieces: ["bad"] }, { pieces: [""] }, { pieces: ["Hello!"] });
    await choices().expect(502);
    const res = await postStream(app, user, `/chats/${chatId}/messages`, { content: "Hi" }).expect(200);
    expect(parseEvents(res.body as string).at(-1)).toMatchObject({ type: "done", message: { content: "Hello!" } });
  });

  it("an AI error gives 502 with the error code, and another user gets 404", async () => {
    fake.next({ status: 401 });
    expect((await choices().expect(502)).body).toEqual({ error: "invalid_key" });
    const other = await userWithSession(app, 2);
    await choices(other).expect(404);
  });

  it("PATCH /me { replyChoicesOn: false } changes GET /me", async () => {
    await request(app.getHttpServer())
      .patch("/me")
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", user.cookie)
      .send({ replyChoicesOn: false })
      .expect(200);
    const me = await request(app.getHttpServer()).get("/me").set("Cookie", user.cookie).expect(200);
    expect(me.body.replyChoicesOn).toBe(false);
  });

  it("PATCH /me { replyChoicesPrompt } changes GET /me, and the next choices follow it", async () => {
    const me = () => request(app.getHttpServer()).patch("/me").set("Origin", WEB_ORIGIN).set("Cookie", user.cookie);
    await me().send({ replyChoicesPrompt: "  Write each choice as an action in *asterisks*.  " }).expect(200);
    const saved = await request(app.getHttpServer()).get("/me").set("Cookie", user.cookie).expect(200);
    expect(saved.body.replyChoicesPrompt).toBe("Write each choice as an action in *asterisks*.");
    fake.next({ pieces: [THREE] });
    await choices().expect(200);
    const instruction = String(fake.requests.at(-1)!.body.messages?.at(-1)?.content);
    expect(instruction).toContain("Write each choice as an action in *asterisks*.");
    expect(instruction.endsWith("Answer only with a JSON array of three strings.")).toBe(true);
  });

  it("PATCH /me with a 501-character replyChoicesPrompt gives 400 and saves nothing", async () => {
    await request(app.getHttpServer())
      .patch("/me")
      .set("Origin", WEB_ORIGIN)
      .set("Cookie", user.cookie)
      .send({ replyChoicesPrompt: "a".repeat(501) })
      .expect(400);
    const me = await request(app.getHttpServer()).get("/me").set("Cookie", user.cookie).expect(200);
    expect(me.body.replyChoicesPrompt).toBe("");
  });
});
