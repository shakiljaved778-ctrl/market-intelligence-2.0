import { describe, expect, it } from "vitest";
import { effectivePlan } from "@/lib/account/types";
import { readMyFatoorahRef, myFatoorahRef } from "@/lib/providers/myfatoorah";
import {
  signStripePayload,
  stripePlanEvent,
  verifyStripeSignature,
  STRIPE_TOLERANCE_S,
} from "@/lib/providers/stripe";
import { buyablePlan, chooseProvider, invoiceAmount, monthFrom } from "./choose";

const SECRET = "whsec_unit_test_only";

describe("Stripe webhook signature", () => {
  const payload = '{"type":"checkout.session.completed"}';
  const t = 1_800_000_000;

  it("accepts Stripe's signature and refuses anything else", () => {
    const header = signStripePayload(payload, SECRET, t);
    expect(verifyStripeSignature(payload, header, SECRET, t + 10)).toBe(true);
    expect(verifyStripeSignature(`${payload} `, header, SECRET, t + 10)).toBe(false);
    expect(verifyStripeSignature(payload, header, "whsec_other", t + 10)).toBe(false);
    expect(verifyStripeSignature(payload, "t=1,v0=abc", SECRET, t)).toBe(false);
    expect(verifyStripeSignature(payload, "", SECRET, t)).toBe(false);
  });

  it("refuses a replayed (old) event", () => {
    const header = signStripePayload(payload, SECRET, t);
    expect(
      verifyStripeSignature(payload, header, SECRET, t + STRIPE_TOLERANCE_S + 1),
    ).toBe(false);
  });
});

describe("Stripe events → plan", () => {
  const ev = (type: string, object: Record<string, unknown>) => ({
    type,
    data: { object: { id: "obj_1", ...object } },
  });
  const meta = { metadata: { user_id: "7", plan: "pro" } };

  it("checkout completed buys the plan", () => {
    expect(
      stripePlanEvent(
        ev("checkout.session.completed", { ...meta, subscription: "sub_9" }),
      ),
    ).toEqual({ userId: 7, plan: "pro", ref: "sub_9" });
  });

  it("a deleted or unpaid subscription returns to Free; active keeps the plan", () => {
    expect(stripePlanEvent(ev("customer.subscription.deleted", meta))?.plan).toBe(
      "free",
    );
    expect(
      stripePlanEvent(
        ev("customer.subscription.updated", { ...meta, status: "unpaid" }),
      )?.plan,
    ).toBe("free");
    expect(
      stripePlanEvent(
        ev("customer.subscription.updated", { ...meta, status: "active" }),
      )?.plan,
    ).toBe("pro");
    expect(
      stripePlanEvent(
        ev("customer.subscription.updated", { ...meta, status: "past_due" }),
      ),
    ).toBeNull();
  });

  it("ignores events without our metadata, other types and bad plans", () => {
    expect(stripePlanEvent(ev("checkout.session.completed", {}))).toBeNull();
    expect(stripePlanEvent(ev("invoice.paid", meta))).toBeNull();
    expect(
      stripePlanEvent(
        ev("checkout.session.completed", {
          metadata: { user_id: "7", plan: "institutional" },
        }),
      ),
    ).toBeNull();
    expect(stripePlanEvent({ nonsense: true })).toBeNull();
  });
});

describe("provider choice and amounts", () => {
  it("QAR goes to MyFatoorah, otherwise Stripe, each only when configured", () => {
    const both = { myfatoorah: true, stripe: true };
    expect(chooseProvider("QAR", both)).toBe("myfatoorah");
    expect(chooseProvider("USD", both)).toBe("stripe");
    expect(chooseProvider("QAR", { myfatoorah: false, stripe: true })).toBe("stripe");
    expect(chooseProvider("USD", { myfatoorah: true, stripe: false })).toBe(
      "myfatoorah",
    );
    expect(chooseProvider("USD", { myfatoorah: false, stripe: false })).toBeNull();
  });

  it("no plan can be bought until the owner sets a price", () => {
    // content/plans.ts: paid prices are null today.
    expect(buyablePlan("pro")).toBeNull();
    expect(buyablePlan("free")).toBeNull();
    expect(buyablePlan("institutional")).toBeNull();
  });

  it("QAR invoices use the 3.64 peg, to the fils", () => {
    expect(invoiceAmount(10, "USD")).toBe(10);
    expect(invoiceAmount(9.99, "QAR")).toBe(36.36);
  });

  it("a one-off payment lasts a calendar month", () => {
    expect(monthFrom(new Date("2026-12-11T10:00:00Z")).toISOString()).toBe(
      "2027-01-11T10:00:00.000Z",
    );
  });

  it("MyFatoorah's reference round-trips and refuses other plans", () => {
    expect(readMyFatoorahRef(myFatoorahRef(12, "proplus"))).toEqual({
      userId: 12,
      plan: "proplus",
    });
    expect(readMyFatoorahRef("12:institutional")).toBeNull();
    expect(readMyFatoorahRef("x:pro")).toBeNull();
  });

  it("a paid plan past its end date reads as Free", () => {
    const now = Date.parse("2026-12-11T00:00:00Z");
    expect(effectivePlan("pro", null, now)).toBe("pro");
    expect(effectivePlan("pro", "2027-01-01T00:00:00Z", now)).toBe("pro");
    expect(effectivePlan("pro", "2026-12-01T00:00:00Z", now)).toBe("free");
  });
});
