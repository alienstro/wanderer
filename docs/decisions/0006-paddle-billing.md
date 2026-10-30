# 0006: Paddle sells energy, and the API owns the billing logic

- Date: 2026-10-29
- Status: Proposed
- Spec: [docs/product/billing.md](../product/billing.md)

## Context

Users must pay for more energy with a monthly plan and with one-time packs. The operator is a person
and cannot collect the sales tax of each country. The Paddle plugin skills put the server code in
Next.js Server Actions, but `AGENTS.md` puts the business rules in the NestJS services.

## Decision

- Paddle is the Merchant of Record. Paddle takes the payments, collects the tax and sends the receipts.
- A new `billing` module in `apps/api` owns the Paddle calls, the webhook endpoint and the tables
  `billing_customers`, `billing_subscriptions`, `billing_payments` and `billing_webhook_events`.
- Only a verified webhook changes the energy. The browser never gives energy.
- The `energy` module keeps the owner of all energy columns. It exports functions that take the
  transaction client, so `billing` saves the webhook event and the energy change in one transaction.
  An in-process event cannot do this, because a crash between the two writes loses the energy.
- A user has three balances: daily, plan and pack. A spend from the plan or pack balance calls the
  paid OpenRouter model, so the shared free cap does not stop a user who paid.
- Each Paddle price keeps its energy amount in `custom_data.energy`.

## Other options

- **Stripe:** lower fees, but the operator must register and pay the tax in each country.
- **Lemon Squeezy:** also a Merchant of Record, but it has fewer subscription APIs and a smaller SDK.
- **Next.js Route Handlers for the webhooks:** this breaks the rule that the business rules go in the
  API, and the web cannot write the energy tables.
- **One balance for all energy:** the daily refill sets the balance, so it removes the paid energy.

## Result

- Add the four tables and the new `users` columns to "Table owners" in `docs/architecture.md` and to
  `apps/api/table-owners.mjs` when the code lands.
- Paid spends cost real OpenRouter credit, so the account needs funds and a low-credit alert.
- Paddle keeps the tax records, so an account deletion can remove the billing rows.
