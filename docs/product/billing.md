# Users buy energy with Paddle (draft)

- Status: Draft. One item blocks the go-live (see "Open items").
- Decision record: [ADR 0006](../decisions/0006-paddle-billing.md)

## Intent

Each user gets free daily energy (PR #61). A spend on a free model uses an OpenRouter `:free` model,
and all users share one daily cap (`energy_settings.free_daily_cap`, now 950). When the cap is full,
each user fails, and no user can pay to continue.

This design lets a user pay for more energy in two ways: a monthly plan and one-time energy packs.
Paddle is the Merchant of Record. Paddle takes the payment, collects the sales tax in each country,
and sends the receipts.

## Goals

- A user can buy an energy pack. The pack energy does not expire.
- A user can start a monthly plan. Each renewal gives a monthly amount of plan energy.
- A spend from paid energy calls the paid OpenRouter model, so the shared free cap does not stop a
  user who paid.
- A user sees the daily, plan and pack energy in the sidebar.
- A user manages the plan, the card and the invoices in the Paddle customer portal.
- A refund or a chargeback takes back the energy that it paid for.

## Non-goals

- A yearly plan. A yearly plan with a monthly grant needs a scheduler. Add it when churn data exists.
- More than one plan. A second plan needs the upgrade and downgrade rules below.
- A free trial. The free daily energy already lets a user try the app.
- Our own billing history screen. The portal shows the invoices.
- Our own receipt emails. Paddle sends them.
- Prices for each country. Paddle converts the USD prices automatically.

## Anti-goals

- The browser must never give energy. Only a verified Paddle webhook gives energy.
- The daily refill must never remove plan energy or pack energy.
- One Paddle event must never give energy two times.
- An older Paddle event must never replace the state of a newer event.

## Decisions of the user

- The app sells a monthly plan and energy packs (option C).
- The user accepted the recommendations of the planning answer for all other points.
- The Paddle Acceptable Use Policy prohibits adult content. The user removed the 18+ category first
  ([ADR 0005](../decisions/0005-no-adult-content.md), PR #87).

## Open items

This item blocks only step 5 (go-live). Steps 1 to 4 can start now.

1. **The seller identity and the country.** The operator is a person, not a company. Paddle needs the
   country for the payouts. The Terms need the country for the governing-law line.

## The three balances

| Balance | Column (owner `energy`) | Source | Reset | Model on a spend |
|---|---|---|---|---|
| Daily | `users.energy` (exists) | The refill at 00:00 UTC | Each day | The `:free` model |
| Plan | `users.plan_energy` (new) | Each paid plan renewal | At each renewal, and to 0 when the plan ends | The paid model |
| Pack | `users.pack_energy` (new) | Each pack purchase | Never | The paid model |

All values are hundredths of energy ([ADR 0004](../decisions/0004-energy-in-hundredths.md)).

### The spend order

1. When the daily balance covers the price, and the shared free cap is not full, the spend takes the
   price from the daily balance and calls the `:free` model.
2. Otherwise, the spend takes the price from the plan balance first, then from the pack balance.
   One spend can split across these two balances. The spend calls the paid model.
3. The daily balance never splits with a paid balance, because the two use different models.
4. When no step covers the price, the spend fails with "Not enough energy".

The paid model id is the free id without `:free` (`apps/api/src/ai/openrouter-prices.ts`). The energy
price already uses the price of the paid version, so the price does not change.

**Caution:** a spend from a paid balance costs real OpenRouter credit. Keep the OpenRouter account
funded, and add an admin alert when the credit is low.

### The ledger

- `energy_entries` gets a `bucket` column (`daily`, `plan`, `pack`). The default is `daily`.
- A spend that splits writes one row for each balance. A refund gives back each row to its balance.
- A refund of a daily row after a refill stays 0, as now. A refund of a plan or pack row always gives
  the energy back.
- New reasons: `purchase` (a pack), `plan_grant` (a renewal), `plan_reset` (the plan ends, or a new
  grant replaces the old balance), and `reversal` (a refund or a chargeback).

### A refund or a chargeback

- **A pack:** take back the pack energy. The pack balance can go below 0. A balance below 0 blocks
  the paid balances, but the daily balance still works.
- **A plan payment:** set the plan balance to 0 and end the plan.
- **A chargeback:** also record an `AppEvent`, so that the admin sees it.

## Plans and packs

These prices are a proposal. The Paddle fee is about 5% + $0.50 for each payment. 1 energy costs
$0.01 at a markup of 0 (ADR 0004). Each net price below stays above $0.01 for each energy.

| Product | Price | Energy | Net for each energy |
|---|---|---|---|
| Plan "Plus" | $9.99 each month | 800 plan energy for each renewal | about $0.0112 |
| Pack S | $4.99 | 350 | about $0.0121 |
| Pack M | $9.99 | 750 | about $0.0120 |
| Pack L | $19.99 | 1,600 | about $0.0116 |

- Paddle keeps the catalog. Each Paddle price has `custom_data.energy` in hundredths, such as
  `{ "energy": 35000 }`. The webhook reads the amount from the price, so a catalog change needs no deploy.
- The prices include the tax. That is the normal practice for consumers.
- Before go-live, check the real spend of the most active users in `energy_entries`, and change the
  numbers if needed.

### Plan rules

| Event | Result |
|---|---|
| The first payment, or a renewal (`transaction.completed` of a subscription) | `plan_reset` of the old balance, then `plan_grant` of the new amount. Unused plan energy does not carry over. |
| A failed renewal (`past_due`) | No new grant. The user keeps the plan energy that is left while Paddle retries. |
| The user cancels | The plan ends at the end of the period (`next_billing_period`). The plan energy stays until then. |
| The plan ends (`subscription.canceled`) | `plan_reset` to 0 |
| A second plan, later | An upgrade uses `prorated_immediately`. A downgrade starts at the next renewal. |

## Checkout

1. The user clicks "Buy" on the pricing page, on the energy card or in the "Not enough energy" toast.
2. The web calls `POST /billing/checkout` with the price id.
3. The API finds or creates the Paddle customer for the user. The API creates a Paddle transaction
   with `custom_data.userId`. The API sends back the transaction id.
4. The web opens the Paddle overlay checkout with that transaction id.
5. After `checkout.completed`, the web shows "Payment received. Adding energy..." and fetches
   `GET /energy` again until the new energy shows.

The server creates the transaction, so a user cannot put another user id in `custom_data`.

Only a signed-in user can buy. A signed-out user sees the prices and a "Sign in to buy" button.

## Webhooks

- The endpoint is `POST /billing/webhooks/paddle` in the NestJS API.
- NestJS starts with `rawBody: true`. The Paddle SDK checks the signature with the raw body and the
  webhook secret. A bad signature gets 401.
- The `billing_webhook_events` table keeps each `event_id` with a unique key. A known event gets 200
  and no action.
- One database transaction saves the event row and gives or takes the energy. The `energy` module
  exports functions that take the transaction client (see "Table owners" in `docs/architecture.md`).
- The subscription row keeps the Paddle `updated_at`. The handler skips an event that is older.
- The handler answers in less than 5 seconds. A non-2xx answer makes Paddle send the event again.

**Caution:** if Cloudflare Access protects `wanderer-api.alienstro.xyz`, it blocks the Paddle calls.
Let `/billing/webhooks/paddle` through the Access policy.

| Paddle event | Action |
|---|---|
| `transaction.completed` (a pack) | Record the payment, then `purchase` |
| `transaction.completed` (a plan) | Record the payment, then `plan_reset` and `plan_grant` |
| `subscription.created`, `subscription.updated` | Save the status, the period end and the scheduled change |
| `subscription.canceled` | Save the status, then `plan_reset` to 0 |
| `adjustment.created` (an approved refund or a chargeback) | `reversal` (see above) |
| `customer.updated` | Save the email |

## The data

The new `billing` module owns these tables:

| Table | Columns |
|---|---|
| `billing_customers` | `user_id` (key), `paddle_customer_id` (unique), `email` |
| `billing_subscriptions` | `paddle_subscription_id` (unique), `user_id`, `status`, `price_id`, `current_period_end`, `scheduled_change` (JSON), `paddle_updated_at` |
| `billing_payments` | `paddle_transaction_id` (unique), `user_id`, `kind` (`pack` or `plan`), `amount` (lowest unit), `currency`, `energy`, `status` |
| `billing_webhook_events` | `event_id` (key), `type`, `occurred_at`, `processed_at` |

The `energy` module keeps the owner of `users.plan_energy`, `users.pack_energy` and `energy_entries`.

### Account deletion and bans

- Before `me` deletes an account, `billing` cancels the Paddle subscription at once. Paddle keeps the
  tax records, so our billing rows can go with the user.
- A ban cancels the plan at the end of the period. A ban gives no automatic refund.

## The API

| Endpoint | Result |
|---|---|
| `GET /billing/catalog` | The plan and pack price ids and their energy, from Paddle, with a cache |
| `POST /billing/checkout` | A Paddle transaction id for the overlay checkout |
| `GET /billing/me` | The plan status, the period end and the scheduled change |
| `POST /billing/portal` | A Paddle customer portal URL for the user |
| `POST /billing/webhooks/paddle` | The Paddle webhook (no session, signature check) |
| `GET /energy` (change) | Also gives `planEnergy` and `packEnergy` |

## The web

- **`/pricing`** is a public page with the plan and the packs. Paddle needs a public pricing page for
  the approval. Paddle.js `PricePreview` shows the local price.
- **The energy card** shows the daily balance with its bar, and the plan and pack balances as one
  line each. A "Get energy" link opens `/pricing`.
- **The "Not enough energy" toast** gets a "Get energy" button.
- **Settings > Billing** shows the plan, the renewal date or the end date, and "Manage billing". The
  button opens the portal.

## The admin

- The user page of the admin shows the plan, the balances and the payments.
- The admin can add pack energy by hand with the existing `admin` reason.
- An `AppEvent` records each payment, refund and chargeback.

## Environments

| Variable | App | Note |
|---|---|---|
| `PADDLE_ENV` | API | `sandbox` or `production` |
| `PADDLE_API_KEY` | API | A secret ([ADR 0003](../decisions/0003-secrets-in-env.md)) |
| `PADDLE_WEBHOOK_SECRET` | API | A secret. Each environment has its own. |
| `NEXT_PUBLIC_PADDLE_ENV` | Web | `sandbox` or `production` |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | Web | A client-side token. It is not a secret. |

- Ask Paddle to approve the domain `wanderer.alienstro.xyz` before go-live.
- The web sets no Content Security Policy now. If one is added, allow the Paddle.js domains.

## Legal pages

- The Terms say that Paddle is the reseller and the Merchant of Record.
- The Terms add the refund policy: a refund within 14 days for energy that the user did not spend.
- The Privacy Policy lists Paddle as a processor of the payment data.
- Raise `TERMS_VERSION` in `packages/shared/src/auth.ts`.

## Tests

- Unit tests for the spend order, the split, the reversal below 0 and the plan reset.
- API tests that send signed webhook payloads: a bad signature, a duplicate event, an older event,
  a pack purchase, a renewal, a cancel and a refund.
- A manual check in the Paddle sandbox with the test cards and the webhook simulator.

## Calls of the builder

Build in this order. Each step works and ships alone.

1. **Three balances.** The new columns, the `bucket` column, the spend order, the paid model call and
   the energy card. No Paddle yet. The admin can add pack energy to test.
2. **The billing module.** The tables, the webhook endpoint, the signature check, the duplicate check
   and the pack credit.
3. **Packs in the web.** `/pricing`, the checkout endpoint, the overlay checkout and the toast button.
4. **The plan.** The renewal grant, the cancel, `GET /billing/me`, the portal and Settings > Billing.
5. **Go-live.** The admin view, the legal pages, the env values in Dokploy, the domain approval and
   the Cloudflare Access rule.
