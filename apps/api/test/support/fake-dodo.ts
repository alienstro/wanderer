import { createHmac } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import DodoPayments from "dodopayments";
import request from "supertest";
import { vi } from "vitest";
import { ENERGY_KEY, USER_KEY } from "../../src/billing/dodo.js";

const SECRET = Buffer.from("a-test-webhook-secret-with-32-bytes!");

/** Dodo Payments in memory. The tests change the state, and then send a webhook. The signature check is the real one. */
export function fakeDodo() {
  const payments = new Map<string, Record<string, unknown>>();
  const subscriptions = new Map<string, Record<string, unknown>>();
  const products = [
    { product_id: "pack", name: "Small pack", price: 499, currency: "USD", is_recurring: false, metadata: { [ENERGY_KEY]: 350 } },
    { product_id: "plan", name: "Plus", price: 999, currency: "USD", is_recurring: true, metadata: { [ENERGY_KEY]: 800 } },
    { product_id: "other", name: "Not for Wanderer", price: 100, currency: "USD", is_recurring: false, metadata: {} },
  ];
  const client = {
    webhooks: new DodoPayments({ bearerToken: "test", webhookKey: `whsec_${SECRET.toString("base64")}`, environment: "test_mode" }).webhooks,
    products: { list: vi.fn(() => products), retrieve: vi.fn(async (id: string) => products.find((p) => p.product_id === id)) },
    payments: { retrieve: vi.fn(async (id: string) => ({ ...payments.get(id) })) },
    subscriptions: {
      retrieve: vi.fn(async (id: string) => ({ ...subscriptions.get(id) })),
      update: vi.fn(async (id: string, change: object) => void Object.assign(subscriptions.get(id) ?? {}, change)),
    },
    checkoutSessions: { create: vi.fn(async () => ({ session_id: "cks_1", checkout_url: "https://test.checkout.dodopayments.com/cks_1" })) },
    customers: {
      create: vi.fn(async () => ({ customer_id: "cus_1" })),
      customerPortal: { create: vi.fn(async () => ({ link: "https://test.customer.dodopayments.com/1" })) },
    },
  };

  return {
    client,
    payments,
    subscriptions,
    pay(id: string, userId: string, more: Record<string, unknown> = {}): void {
      payments.set(id, {
        payment_id: id,
        status: "succeeded",
        total_amount: 499,
        refund_status: null,
        refunds: [],
        disputes: [],
        is_update_payment_method: false,
        subscription_id: null,
        product_cart: [{ product_id: "pack", quantity: 1 }],
        metadata: { [USER_KEY]: userId },
        created_at: "2027-01-01T00:00:00Z",
        ...more,
      });
    },
    subscribe(id: string, userId: string, more: Record<string, unknown> = {}): void {
      subscriptions.set(id, {
        subscription_id: id,
        status: "active",
        product_id: "plan",
        quantity: 1,
        next_billing_date: "2027-02-01T00:00:00Z",
        cancel_at_next_billing_date: false,
        metadata: { [USER_KEY]: userId },
        ...more,
      });
    },
  };
}

/** Sends a webhook as Dodo does: with no session and no Origin header. */
export function sendWebhook(app: NestExpressApplication, type: string, data: object, signature?: string): request.Test {
  const body = JSON.stringify({ business_id: "bus_1", type, timestamp: new Date().toISOString(), data });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signed = createHmac("sha256", SECRET).update(`msg_1.${timestamp}.${body}`).digest("base64");
  return request(app.getHttpServer())
    .post("/billing/webhooks/dodo")
    .set({ "content-type": "application/json", "webhook-id": "msg_1", "webhook-timestamp": timestamp, "webhook-signature": signature ?? `v1,${signed}` })
    .send(body);
}
