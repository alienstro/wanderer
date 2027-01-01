import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { DODO, USER_KEY } from "../../src/billing/dodo.js";
import { PrismaService } from "../../src/prisma/prisma.service.js";
import { createTestApp } from "../support/app.js";
import { WEB_ORIGIN } from "../support/env.js";
import { fakeDodo, sendWebhook } from "../support/fake-dodo.js";
import { type TestUser, userWithSession } from "../support/users.js";

describe("billing", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let dodo: ReturnType<typeof fakeDodo>;
  let buyer: TestUser;
  let admin: TestUser;

  beforeEach(async () => {
    await app?.close();
    dodo = fakeDodo();
    app = await createTestApp({ overrides: [{ token: DODO, useValue: dodo.client }] });
    prisma = app.get(PrismaService);
    await prisma.user.deleteMany();
    buyer = await userWithSession(app, 1);
    admin = await userWithSession(app, 2, { role: "admin" });
  });
  afterAll(() => app.close());

  const balances = async () => {
    const { planEnergy, packEnergy } = await prisma.user.findUniqueOrThrow({ where: { id: buyer.user.id } });
    return { plan: planEnergy / 100, pack: packEnergy / 100 };
  };
  const paid = (id: string, type = "payment.succeeded") => sendWebhook(app, type, { payment_id: id }).expect(200);
  const post = (path: string, body: object = {}, user = buyer) =>
    request(app.getHttpServer()).post(path).set({ cookie: user.cookie, origin: WEB_ORIGIN }).send(body);

  describe("packs", () => {
    it("a paid pack gives its energy one time, also when the webhook comes two times at once", async () => {
      dodo.pay("pay_1", buyer.user.id);
      await Promise.all([paid("pay_1"), paid("pay_1")]);
      await paid("pay_1");
      expect(await balances()).toEqual({ plan: 0, pack: 350 });
      const entries = await prisma.energyEntry.findMany({ where: { userId: buyer.user.id } });
      expect(entries).toMatchObject([{ reason: "purchase", bucket: "pack", amount: 35_000 }]);
    });

    it("a wrong signature gives 401 and no energy", async () => {
      dodo.pay("pay_1", buyer.user.id);
      await sendWebhook(app, "payment.succeeded", { payment_id: "pay_1" }, "v1,d3Jvbmc=").expect(401);
      expect(await balances()).toEqual({ plan: 0, pack: 0 });
    });

    it("the energy comes from the product, so metadata in a payment link gives no more energy", async () => {
      dodo.pay("pay_1", buyer.user.id, { metadata: { [USER_KEY]: buyer.user.id, wanderer_energy: 999_999 } });
      await paid("pay_1");
      expect(await balances()).toEqual({ plan: 0, pack: 350 });
    });

    it("a product of a different app, a failed payment and an unknown user give nothing", async () => {
      dodo.pay("pay_other", buyer.user.id, { product_cart: [{ product_id: "other", quantity: 1 }] });
      dodo.pay("pay_failed", buyer.user.id, { status: "failed" });
      dodo.pay("pay_unknown", "7c9e6679-7425-40de-944b-e07fc1f90ae7");
      dodo.pay("pay_text", "not-an-id");
      for (const id of ["pay_other", "pay_failed", "pay_unknown", "pay_text"]) {
        await paid(id);
      }
      expect(await balances()).toEqual({ plan: 0, pack: 0 });
      expect(await prisma.billingPayment.count()).toBe(0);
    });

    it("a refund takes the energy back, also below 0", async () => {
      dodo.pay("pay_1", buyer.user.id);
      await paid("pay_1");
      await prisma.user.update({ where: { id: buyer.user.id }, data: { packEnergy: 10_000 } });
      dodo.pay("pay_1", buyer.user.id, { refund_status: "full" });
      await paid("pay_1", "refund.succeeded");
      await paid("pay_1", "refund.succeeded");
      expect(await balances()).toEqual({ plan: 0, pack: -250 });
    });

    it("a refund webhook before the payment webhook gives no energy", async () => {
      dodo.pay("pay_1", buyer.user.id, { refund_status: "full" });
      await paid("pay_1", "refund.succeeded");
      await paid("pay_1");
      expect(await balances()).toEqual({ plan: 0, pack: 0 });
    });

    it("a dispute takes the energy, and a won dispute gives it back", async () => {
      dodo.pay("pay_1", buyer.user.id);
      await paid("pay_1");
      dodo.pay("pay_1", buyer.user.id, { disputes: [{ dispute_status: "dispute_opened" }] });
      await paid("pay_1", "dispute.opened");
      expect((await balances()).pack).toBe(0);
      dodo.pay("pay_1", buyer.user.id, { disputes: [{ dispute_status: "dispute_won" }] });
      await paid("pay_1", "dispute.won");
      expect((await balances()).pack).toBe(350);
    });

    it("an error from Dodo gives 500, so Dodo sends the webhook again", async () => {
      dodo.pay("pay_1", buyer.user.id);
      dodo.client.payments.retrieve.mockRejectedValueOnce(new Error("down"));
      await sendWebhook(app, "payment.succeeded", { payment_id: "pay_1" }).expect(500);
      await paid("pay_1");
      expect((await balances()).pack).toBe(350);
    });
  });

  describe("the plan", () => {
    const month = (id: string, created_at: string, more = {}) =>
      dodo.pay(id, buyer.user.id, { subscription_id: "sub_1", product_cart: null, metadata: {}, total_amount: 999, created_at, ...more });
    const changed = (type = "subscription.updated") => sendWebhook(app, type, { subscription_id: "sub_1" }).expect(200);

    beforeEach(async () => {
      dodo.subscribe("sub_1", buyer.user.id);
      month("pay_1", "2027-01-01T00:00:00Z");
      await paid("pay_1");
    });

    it("a renewal replaces the plan energy that is left, and a change of the card gives none", async () => {
      expect((await balances()).plan).toBe(800);
      await prisma.user.update({ where: { id: buyer.user.id }, data: { planEnergy: 5_000 } });
      month("pay_card", "2027-01-15T00:00:00Z", { is_update_payment_method: true, total_amount: 0 });
      await paid("pay_card");
      expect((await balances()).plan).toBe(50);
      month("pay_2", "2027-02-01T00:00:00Z");
      await paid("pay_2");
      expect((await balances()).plan).toBe(800);
      // The first payment webhook again changes nothing.
      await paid("pay_1");
      expect((await balances()).plan).toBe(800);
    });

    it("a cancel keeps the energy to the end of the period, and the end removes it", async () => {
      dodo.subscribe("sub_1", buyer.user.id, { cancel_at_next_billing_date: true });
      await changed();
      expect((await balances()).plan).toBe(800);
      const me = await request(app.getHttpServer()).get("/billing/me").set("cookie", buyer.cookie).expect(200);
      expect(me.body.plan).toEqual({ onHold: false, ending: true, periodEndsAt: "2027-02-01T00:00:00.000Z" });
      dodo.subscribe("sub_1", buyer.user.id, { status: "expired" });
      await changed("subscription.expired");
      expect((await balances()).plan).toBe(0);
    });

    it("a failed renewal keeps the energy and shows the plan on hold", async () => {
      dodo.subscribe("sub_1", buyer.user.id, { status: "on_hold" });
      await changed("subscription.on_hold");
      expect((await balances()).plan).toBe(800);
      const me = await request(app.getHttpServer()).get("/billing/me").set("cookie", buyer.cookie).expect(200);
      expect(me.body.plan.onHold).toBe(true);
    });

    it("a full refund of the newest payment ends the plan, and a refund of an older one does not", async () => {
      month("pay_2", "2027-02-01T00:00:00Z");
      await paid("pay_2");
      month("pay_1", "2027-01-01T00:00:00Z", { refund_status: "full" });
      await paid("pay_1", "refund.succeeded");
      expect((await balances()).plan).toBe(800);
      month("pay_2", "2027-02-01T00:00:00Z", { refund_status: "full" });
      await paid("pay_2", "refund.succeeded");
      expect((await balances()).plan).toBe(0);
      expect(dodo.client.subscriptions.update).toHaveBeenCalledExactlyOnceWith("sub_1", { status: "cancelled" });
    });

    it("a user with a plan cannot buy a second plan, but can buy a pack", async () => {
      const res = await post("/billing/checkout", { productId: "plan" }).expect(409);
      expect(res.body).toEqual({ error: "plan_exists" });
      await post("/billing/checkout", { productId: "pack" }).expect(200);
    });

    it("a deleted account ends the plan first, and a Dodo error keeps the account", async () => {
      const remove = () => request(app.getHttpServer()).delete("/me").set({ cookie: buyer.cookie, origin: WEB_ORIGIN });
      dodo.client.subscriptions.update.mockRejectedValueOnce(new Error("down"));
      await remove().expect(502);
      expect(await prisma.user.count({ where: { id: buyer.user.id } })).toBe(1);
      await remove().expect(204);
      expect(dodo.client.subscriptions.update).toHaveBeenLastCalledWith("sub_1", { status: "cancelled" });
    });

    it("a ban stops the renewals", async () => {
      await request(app.getHttpServer())
        .post(`/admin/users/${buyer.user.id}/ban`)
        .set({ cookie: admin.cookie, origin: WEB_ORIGIN })
        .expect((res) => expect(res.status).toBeLessThan(300));
      expect(dodo.client.subscriptions.update).toHaveBeenCalledWith("sub_1", { cancel_at_next_billing_date: true });
    });
  });

  describe("the shop", () => {
    it("the catalog shows only the energy products, the plan first", async () => {
      const res = await request(app.getHttpServer()).get("/billing/catalog").expect(200);
      expect(res.body.products).toEqual([
        { id: "plan", kind: "plan", name: "Plus", price: 999, currency: "USD", energy: 800 },
        { id: "pack", kind: "pack", name: "Small pack", price: 499, currency: "USD", energy: 350 },
      ]);
    });

    it("a checkout uses the user of the session and one saved customer", async () => {
      const res = await post("/billing/checkout", { productId: "pack" }).expect(200);
      expect(res.body).toEqual({ url: "https://test.checkout.dodopayments.com/cks_1" });
      await post("/billing/checkout", { productId: "pack" }).expect(200);
      expect(dodo.client.customers.create).toHaveBeenCalledTimes(1);
      expect(dodo.client.checkoutSessions.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ customer: { customer_id: "cus_1" }, metadata: { [USER_KEY]: buyer.user.id } }),
      );
    });

    it("a visitor, an unknown product and a product of a different app cannot start a checkout", async () => {
      await request(app.getHttpServer()).post("/billing/checkout").set("origin", WEB_ORIGIN).send({ productId: "pack" }).expect(401);
      await post("/billing/checkout", { productId: "nope" }).expect(404);
      await post("/billing/checkout", { productId: "other" }).expect(404);
      await post("/billing/checkout", {}).expect(400);
    });

    it("the portal opens only for a user with a customer", async () => {
      await post("/billing/portal").expect(404);
      await post("/billing/checkout", { productId: "pack" }).expect(200);
      const res = await post("/billing/portal").expect(200);
      expect(res.body.url).toContain("dodopayments.com");
    });
  });

  it("with no keys, the shop is off and an account delete still works", async () => {
    await app.close();
    app = await createTestApp();
    const res = await request(app.getHttpServer()).get("/billing/catalog").expect(200);
    expect(res.body).toEqual({ products: [] });
    await sendWebhook(app, "payment.succeeded", { payment_id: "pay_1" }).expect(404);
    await request(app.getHttpServer()).delete("/me").set({ cookie: buyer.cookie, origin: WEB_ORIGIN }).expect(204);
  });
});
