import { describe, expect, it } from "vitest";
import { db, resetDb } from "../src/db";
import { computeTotals, isPriceLockActive, lastSinglePenDispatch } from "../src/lib/pricing";
import type { Order } from "../src/types";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2027-01-20T10:00:00Z");

describe("isPriceLockActive", () => {
  it("is off when there was no previous single pen", () => {
    expect(isPriceLockActive(null, now)).toBe(false);
  });
  it("is on 24 days after dispatch", () => {
    expect(isPriceLockActive(new Date(now.getTime() - 24 * DAY), now)).toBe(true);
  });
  it("is off 25 days and 1 hour after dispatch", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY - 60 * 60 * 1000);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
  it("is on one minute before exactly 25 days", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY + 60 * 1000);
    expect(isPriceLockActive(dispatched, now)).toBe(true);
  });
  it("is off at exactly 25 x 24 hours", () => {
    expect(isPriceLockActive(new Date(now.getTime() - 25 * DAY), now)).toBe(false);
  });
  it("is off 25 days and 23 hours after dispatch", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY - 23 * 60 * 60 * 1000);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
});

describe("computeTotals", () => {
  resetDb();

  it("adds delivery to a zero-VAT order", () => {
    const t = computeTotals(
      [{ productId: 1, quantity: 1, unitPrice: "109.00" }],
      db.products,
      "4.99",
    );
    expect(t).toEqual({
      subtotal: "109.00",
      vat: "0.00",
      delivery: "4.99",
      total: "113.99",
    });
  });

  it("works out the VAT included in a 20% item", () => {
    const t = computeTotals(
      [{ productId: 3, quantity: 1, unitPrice: "12.00" }],
      db.products,
      "4.99",
    );
    expect(t.vat).toBe("2.00");
    expect(t.total).toBe("16.99");
  });

  it("returns total as a 2-decimal money string, not a concatenated string", () => {
    const t = computeTotals(
      [{ productId: 1, quantity: 2, unitPrice: "149.00" }],
      db.products,
      "4.99",
    );
    expect(t.subtotal).toBe("298.00");
    expect(t.total).toBe("302.99");
  });

  it("extracts the VAT already included in mixed-rate orders", () => {
    // Vitamin D 12.00 (20%) x2 + sharps bin 3.50 (20%) + pen 149.00 (0%)
    const t = computeTotals(
      [
        { productId: 3, quantity: 2, unitPrice: "12.00" },
        { productId: 4, quantity: 1, unitPrice: "3.50" },
        { productId: 1, quantity: 1, unitPrice: "149.00" },
      ],
      db.products,
      "4.99",
    );
    // VAT inside 27.50 gross at 20% = 27.50 / 6 = 4.58
    expect(t.vat).toBe("4.58");
    expect(t.total).toBe("181.49");
  });
});

describe("lastSinglePenDispatch", () => {
  const order = (id: number, productId: number, dispatchedAt: Date | null): Order => ({
    id,
    userId: "u_alice",
    status: dispatchedAt ? "dispatched" : "paid",
    lines: [{ productId, quantity: 1, unitPrice: "149.00" }],
    subtotal: "149.00",
    vat: "0.00",
    delivery: "4.99",
    total: "153.99",
    createdAt: new Date("2026-10-01T10:00:00Z"),
    dispatchedAt,
    paymentId: "pay_1",
  });

  it("returns the most recent single-pen dispatch, not the first in the list", () => {
    resetDb();
    const older = new Date("2026-11-01T10:00:00Z");
    const newer = new Date("2027-01-05T10:00:00Z");
    const orders = [order(1, 1, older), order(2, 1, newer)];
    expect(lastSinglePenDispatch(orders, db.products)).toEqual(newer);
  });

  it("ignores non-pen orders and undispatched orders", () => {
    resetDb();
    const pen = new Date("2026-12-01T10:00:00Z");
    const orders = [order(1, 1, pen), order(2, 3, new Date("2027-01-10T10:00:00Z")), order(3, 2, null)];
    expect(lastSinglePenDispatch(orders, db.products)).toEqual(pen);
  });
});
