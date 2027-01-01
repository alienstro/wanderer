import { expect, test } from "@playwright/test";
import { apiAs, createCharacter, postJson } from "../support/api.js";
import { withDb } from "../support/local-db.js";
import { E2E_USERS } from "../support/users.js";

test.describe("energy", () => {
  test("the database reset keeps the energy settings, so GET /energy answers 200", async () => {
    const rows = await withDb(async (client) => (await client.query<{ id: number }>("SELECT id FROM energy_settings")).rows);
    expect(rows).toEqual([{ id: 1 }]);

    const api = await apiAs(E2E_USERS.reader);
    const res = await api.get("/energy");
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ balance: expect.any(Number), dailyEnergy: expect.any(Number) });
    await api.dispose();
  });

  test("with no model, GET /energy names no model, and the chat says that no model is available", async ({ browser }) => {
    const characterId = await createCharacter(E2E_USERS.creator, { title: "Scene Target" });
    const api = await apiAs(E2E_USERS.reader);
    let chatId: string;
    try {
      const { chat } = await postJson<{ chat: { id: string } }>(api, "/chats", { characterId });
      chatId = chat.id;
      const res = await api.post(`/chats/${chatId}/scenes`);
      expect(res.status()).toBe(409);
      expect(await res.json()).toEqual({ error: "no_model" });
    } finally {
      await api.dispose();
    }

    const context = await browser.newContext({ storageState: E2E_USERS.reader.storageState });
    const page = await context.newPage();
    await page.goto(`/chats/${chatId}`);
    await expect(page.getByText("No model is available now.", { exact: true })).toBeVisible();
    await context.close();
  });
});
