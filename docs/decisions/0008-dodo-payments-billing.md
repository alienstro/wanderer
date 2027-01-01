# 0008: Dodo Payments sells energy, and the API reads its state at each webhook

- Date: 2027-01-01
- Status: Accepted
- Spec: [docs/product/billing.md](../product/billing.md)

## Context

Users must pay for more energy with a monthly plan and with one-time packs. The operator is a person
and cannot collect the sales tax of each country, so a Merchant of Record must sell the energy. The
first draft used Paddle. The user chose Dodo Payments in its place. No Paddle code existed.

A webhook can come two times, late, or in the wrong order. The usual answer is a table of event ids
and a date check for each row.

## Decision

- Dodo Payments is the Merchant of Record. It takes the payments, collects the tax and sends the receipts.
- The `billing` module in `apps/api` owns the Dodo calls, the webhook and the tables
  `billing_customers`, `billing_subscriptions` and `billing_payments`.
- Only a webhook with a correct signature changes the energy. The browser never gives energy.
- A webhook only says **which** payment or subscription changed. The API then reads the state from Dodo,
  and corrects the energy by the difference to `billing_payments.credited_energy`. A lock for each Dodo
  id starts before the read. So a second, late or early webhook changes nothing, and no event table is
  necessary.
- The energy amount comes from the metadata of the Dodo **product** (`wanderer_energy`). It never comes
  from the metadata of a payment, because a buyer can set that in the URL of a static payment link.
- The API makes the Dodo customer with the Google email of the user. The portal opens only for that
  customer, because a buyer can type the email of a different person in a checkout.
- A user has three balances: daily, plan and pack. A spend from the plan or pack balance calls the paid
  OpenRouter model, so the shared free cap does not stop a user who paid.
- The tax comes on top of the price. With the tax in the price, a sale in a country with a high tax
  pays less than the energy costs.
- Dodo hosts the checkout page. The web app has no payment script and no payment key.

## Other options

- **Paddle:** also a Merchant of Record. The user chose Dodo Payments. Paddle costs 5% + $0.50 for each
  sale, and Dodo costs 4% + $0.40, with 1.5% more outside the US and 0.5% more for a plan.
- **Stripe:** lower fees, but the operator must register and pay the tax in each country.
- **A table of event ids:** it stops a second event, but not an old event after a new one.
- **The credits of Dodo Payments:** the energy would be in two systems, and each reply would wait for Dodo.
- **One balance for all energy:** the daily refill sets the balance, so it removes the paid energy.

## Result

- The [Merchant Acceptance Policy](https://docs.dodopayments.com/miscellaneous/merchant-acceptance) does
  not allow "AI-generated relationship companions" or in-game currencies, and reviews each chatbot. Ask
  Dodo Payments for a written approval before the live mode. [ADR 0005](0005-no-adult-content.md) stays true.
- A sync holds one database connection during two or three Dodo calls. This is fine for a small number of
  sales. Use a job queue when many sales come at the same time.
- Paid spends cost real OpenRouter credit, so that account needs funds.
- Dodo keeps the tax records, so an account deletion can remove the billing rows.
