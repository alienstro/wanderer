import DodoPayments from "dodopayments";
import { ENERGY_KEY } from "../billing/dodo.js";

/**
 * Makes the plan and the packs of docs/product/billing.md in Dodo Payments. A product with the same name stays as it is.
 * It uses DODO_PAYMENTS_API_KEY and DODO_PAYMENTS_ENVIRONMENT.
 * Run `node dist/scripts/create-dodo-products.js --dry-run`, then without `--dry-run`.
 */
const PRODUCTS = [
  { name: "Plus", cents: 999, energy: 800, monthly: true, description: "800 energy for Wanderer each month." },
  { name: "Small pack", cents: 499, energy: 350, monthly: false, description: "350 energy for Wanderer. It does not expire." },
  { name: "Medium pack", cents: 999, energy: 750, monthly: false, description: "750 energy for Wanderer. It does not expire." },
  { name: "Large pack", cents: 1999, energy: 1600, monthly: false, description: "1,600 energy for Wanderer. It does not expire." },
];

const dryRun = process.argv.includes("--dry-run");
const environment = process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode";
const dodo = new DodoPayments({ bearerToken: process.env.DODO_PAYMENTS_API_KEY, environment });

const names = new Set<string | null | undefined>();
for await (const product of dodo.products.list()) {
  names.add(product.name);
}
for (const { name, cents, energy, monthly, description } of PRODUCTS) {
  if (names.has(name)) {
    console.log(`${environment}: "${name}" exists.`);
    continue;
  }
  if (!dryRun) {
    const base = { currency: "USD", price: cents, tax_inclusive: false } as const;
    const month = { payment_frequency_count: 1, payment_frequency_interval: "Month" } as const;
    // Dodo needs an end for each subscription, so the plan ends after 10 years.
    const term = { subscription_period_count: 10, subscription_period_interval: "Year" } as const;
    await dodo.products.create({
      name,
      description,
      tax_category: "saas",
      price: monthly ? { type: "recurring_price", ...base, ...month, ...term } : { type: "one_time_price", ...base },
      metadata: { [ENERGY_KEY]: energy },
    });
  }
  console.log(`${environment}: "${name}" ${dryRun ? "would be made" : "was made"} with ${energy} energy.`);
}
