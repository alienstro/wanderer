# Users buy energy with Dodo Payments

- Status: Built for the test mode. Two items block the live mode (see "Open items").
- Decision record: [ADR 0008](../decisions/0008-dodo-payments-billing.md)

## Intent

Each user gets free daily energy. A spend on a free model uses an OpenRouter `:free` model, and all
users share one daily cap (`energy_settings.free_daily_cap`). When the cap is full, each user fails.

A user can pay for more energy in two ways: a monthly plan and one-time energy packs. Dodo Payments is
the Merchant of Record: it takes the payment, collects the sales tax, and sends the receipts.

## Goals

- A user can buy an energy pack. The pack energy does not expire.
- A user can start a monthly plan. Each renewal gives a monthly amount of plan energy.
- A spend from paid energy calls the paid OpenRouter model, so the shared free cap does not stop a
  user who paid.
- A user sees the daily, plan and pack energy.
- A user manages the plan, the card and the invoices in the Dodo Payments portal.
- A refund or a dispute takes back the energy that it paid for.

## Non-goals

- A yearly plan, more than one plan, and a free trial.
- Our own billing history screen and our own receipt emails. Dodo Payments has both.
- A payments screen for the admin. The Dodo dashboard shows the payments, and the energy history of a
  user in the admin shows each purchase and each reversal.

## Open items

1. **The policy.** The Dodo Payments policy does not allow "AI-generated relationship companions" or
   in-game currencies, and reviews each chatbot. The operator asks `compliance@dodopayments.com` for an
   approval, and keeps the answer.
2. **The account.** The operator passes the identity check and adds a bank account for the payouts.

## The three balances

| Balance | Column (owner `energy`) | Source | Reset | Model on a spend |
|---|---|---|---|---|
| Daily | `users.energy` | The refill at 00:00 UTC | Each day | The `:free` model |
| Plan | `users.plan_energy` | Each paid plan renewal | At each renewal, and to 0 when the plan ends | The paid model |
| Pack | `users.pack_energy` | Each pack purchase | Never | The paid model |

All values are hundredths of energy ([ADR 0004](../decisions/0004-energy-in-hundredths.md)).

### The spend order

1. When the daily balance covers the price, and the shared free cap is not full, the spend takes the
   price from the daily balance and calls the `:free` model.
2. Otherwise, the spend takes the price from the plan balance first, then from the pack balance.
   One spend can split across these two balances. The spend calls the paid model.
3. The daily balance never splits with a paid balance, because the two use different models.
4. When no step covers the price, the spend fails with "Not enough energy".

**Caution:** a spend from a paid balance costs real OpenRouter credit. Keep the OpenRouter account funded.

### The ledger

- Each row of `energy_entries` has a `bucket` (`daily`, `plan`, `pack`).
- A spend that splits writes one row for each balance. A refund of a failed call gives back each row.
- The billing reasons are `purchase`, `plan_grant`, `plan_reset` and `reversal`.

## Plans and packs

The fee of Dodo Payments is 4% + $0.40 for each sale, 1.5% more outside the US, and 0.5% more for a plan.
1 energy costs $0.01 at a markup of 0. Each net price below is for a sale outside the US.

| Product | Price, before tax | Energy | Net for each energy |
|---|---|---|---|
| Plan "Plus" | $9.99 each month | 800 for each renewal | about $0.0112 |
| Small pack | $4.99 | 350 | about $0.0123 |
| Medium pack | $9.99 | 750 | about $0.0121 |
| Large pack | $19.99 | 1,600 | about $0.0116 |

- Dodo Payments keeps the products. The metadata `wanderer_energy` of a product holds its energy, such as
  `350`. The shop shows each product that has this key, so a new pack needs no deploy.
- Dodo Payments adds the tax at the checkout.

### Plan rules

| Event | Result |
|---|---|
| The first payment, or a renewal | The plan energy that is left ends, and the new amount starts |
| A failed renewal (`on_hold`, `past_due`) | No new energy. The user keeps the plan energy that is left. |
| The user cancels | The plan and its energy stay to the end of the period |
| The plan ends (`expired`, `cancelled`) | The plan energy goes to 0 |
| A change of the card | Nothing. This payment of 0 buys nothing. |

### Refunds and disputes

| Case | A pack | The newest plan payment |
|---|---|---|
| A full refund, or an open or lost dispute | All its energy goes away. The pack balance can go below 0. | The plan energy goes to 0, and the plan ends |
| A partial refund | The same part of its energy goes away | No change |
| A dispute that the seller wins | The energy comes back | No change. The admin can add pack energy. |

A refund of an older plan payment changes nothing, because its month is over. A pack balance below 0
blocks the paid balances. The daily balance still works.

## Checkout

1. The user clicks "Buy" on `/pricing`.
2. The web calls `POST /billing/checkout` with the product id.
3. The API finds or creates the Dodo customer, and makes a checkout session with the user id in the metadata.
4. The browser opens the checkout page of Dodo Payments.
5. Dodo Payments sends the user back to `/pricing` with the result. The page removes the query from the
   URL, because it has the email of the user, and loads the balance again for one minute.

## The API

| Endpoint | Result |
|---|---|
| `GET /billing/catalog` | The plan and the packs, with a cache of 5 minutes. Empty when the shop is off. |
| `POST /billing/checkout` | The URL of a checkout page. 409 `plan_exists` for a second plan. |
| `GET /billing/me` | The plan, its end or renewal date, and `hasPortal` |
| `POST /billing/portal` | The URL of the customer portal |
| `POST /billing/webhooks/dodo` | The webhook. It has no session. The signature is the check. |

A webhook error gives a 500, and Dodo Payments sends the webhook again for about one day.

## Account deletion and bans

- Before `me` deletes an account, `billing` cancels the plan at once. When Dodo Payments does not answer,
  the account stays, so nobody pays for a deleted account.
- A ban stops the renewals. A ban gives no automatic refund.

## Tests

- `apps/api/src/billing/payment-worth.test.ts`: refunds and disputes.
- `apps/api/test/billing/billing.e2e.test.ts`: real signatures, double and early webhooks, renewals, cancels,
  refunds, disputes, bans and deletions.
- A manual check with the test cards before each change of the payment flow.
