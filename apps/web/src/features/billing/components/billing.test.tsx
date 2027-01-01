import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BillingMe, BillingProduct } from "@wanderer/shared";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlanSection } from "./plan-section";
import { PricingView } from "./pricing-view";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const products: BillingProduct[] = [
  { id: "plan", kind: "plan", name: "Plus", price: 999, currency: "USD", energy: 800 },
  { id: "pack", kind: "pack", name: "Large pack", price: 1999, currency: "USD", energy: 1600 },
];
const noPlan: BillingMe = { plan: null, hasPortal: false };
const renewing = { onHold: false, ending: false, periodEndsAt: "2027-02-10T04:00:00.000Z" };
const PAY_URL = "https://test.checkout.dodopayments.com/cks_1";

interface Answers {
  signedIn?: boolean;
  catalog?: BillingProduct[];
  billing?: BillingMe;
  post?: () => Response;
}

function stubApi({ signedIn = true, catalog = products, billing = noPlan, post = () => Response.json({ url: PAY_URL }) }: Answers = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") return post();
    if (url.endsWith("/billing/catalog")) return Response.json({ products: catalog });
    if (url.endsWith("/billing/me")) return Response.json(billing);
    if (url.endsWith("/me") && signedIn) return Response.json({ id: "u1", activeProxy: null });
    return Response.json({ error: "unauthorized" }, { status: 401 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function show(view: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{view}</QueryClientProvider>);
}

const assign = vi.fn();

beforeEach(() => {
  vi.stubGlobal("location", { ...window.location, assign });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("PricingView", () => {
  it("a visitor sees the prices and a link to log in", async () => {
    stubApi({ signedIn: false });
    show(<PricingView status={null} />);
    expect(await screen.findByText("$9.99")).toBeInTheDocument();
    expect(screen.getByText("$19.99")).toBeInTheDocument();
    expect(screen.getByText("1,600 energy")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Log in to buy" })).toHaveLength(2);
  });

  it("a click on Buy opens the payment page for that product", async () => {
    const fetchMock = stubApi();
    show(<PricingView status={null} />);
    await userEvent.click(await screen.findByRole("button", { name: "Buy Large pack" }));
    const [url, init] = fetchMock.mock.calls.find(([, options]) => options?.method === "POST")!;
    expect(url).toMatch(/\/billing\/checkout$/);
    expect(JSON.parse(String(init?.body))).toEqual({ productId: "pack" });
    expect(assign).toHaveBeenCalledWith(PAY_URL);
  });

  it("a failed checkout shows an error, and the user can try again", async () => {
    stubApi({ post: () => Response.json({ error: "billing_unavailable" }, { status: 502 }) });
    show(<PricingView status={null} />);
    const buy = await screen.findByRole("button", { name: "Buy Large pack" });
    await userEvent.click(buy);
    expect(await screen.findByRole("alert")).toHaveTextContent("The payment page did not open. Try again.");
    expect(buy).toBeEnabled();
  });

  it("a user with a plan sees Manage your plan in place of the buy button", async () => {
    stubApi({ billing: { plan: renewing, hasPortal: true } });
    show(<PricingView status={null} />);
    expect(await screen.findByRole("link", { name: "Manage your plan" })).toHaveAttribute("href", "/settings");
    expect(screen.queryByRole("button", { name: "Start the plan Plus" })).not.toBeInTheDocument();
  });

  it("after a payment, the page says thank you and removes the query with the email from the URL", async () => {
    stubApi();
    show(<PricingView status="succeeded" />);
    expect(await screen.findByRole("status")).toHaveTextContent("Your payment is complete");
    expect(replace).toHaveBeenCalledWith("/pricing");
  });

  it("a failed payment says so, and an unknown state says that the bank still checks", () => {
    stubApi();
    show(<PricingView status="failed" />);
    expect(screen.getByRole("alert")).toHaveTextContent("The payment did not complete.");
    show(<PricingView status="processing" />);
    expect(screen.getByRole("status")).toHaveTextContent("Your bank still checks the payment.");
  });

  it("when the shop is off, the page says that energy is not for sale", async () => {
    stubApi({ catalog: [] });
    show(<PricingView status={null} />);
    expect(await screen.findByText(/Energy is not for sale now/)).toBeInTheDocument();
  });
});

describe("PlanSection", () => {
  it.each([
    [renewing, "Your plan renews on February 10, 2027."],
    [{ ...renewing, ending: true }, "Your plan ends on February 10, 2027."],
    [{ ...renewing, onHold: true }, "Your plan is on hold. Open your billing page to check your payment."],
  ])("shows the state of the plan", async (plan, text) => {
    stubApi({ billing: { plan, hasPortal: true } });
    show(<PlanSection />);
    expect(await screen.findByText(text)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Manage billing" }));
    expect(assign).toHaveBeenCalledWith(PAY_URL);
  });

  it("shows nothing when the shop is off and the user never paid", async () => {
    const fetchMock = stubApi({ catalog: [] });
    show(<PlanSection />);
    await vi.waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.endsWith("/billing/me"))).toBe(true));
    expect(screen.queryByText("Billing")).not.toBeInTheDocument();
  });
});
