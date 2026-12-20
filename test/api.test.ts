import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app";
import { resetDb } from "../src/db";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("API", () => {
  it("lists products", async () => {
    const res = await app.request("/products");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: unknown[] };
    expect(json.data.length).toBe(4);
  });

  it("refuses to place an order without a user", async () => {
    const res = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] });
    expect(res.status).toBe(401);
  });

  it("places an order at the standard price for a first-time customer", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { total: string; status: string } };
    expect(json.data.status).toBe("pending");
    expect(json.data.total).toBe("153.99");
  });

  it("rejects an unknown product", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 999, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });

  it("does not let a customer view another customer's order", async () => {
    const created = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    const { data } = (await created.json()) as { data: { id: number } };

    const asBob = await app.request(`/orders/${data.id}`, { headers: { "x-user-id": "u_bob" } });
    expect(asBob.status).toBe(404);

    const asAlice = await app.request(`/orders/${data.id}`, { headers: { "x-user-id": "u_alice" } });
    expect(asAlice.status).toBe(200);
  });

  const pay = (orderId: number, paymentId: string) =>
    post(
      "/webhooks/payment",
      { orderId, paymentId, status: "paid" },
      { "x-webhook-secret": "test-secret" },
    );
  const placeOrder = async (userId: string) => {
    const res = await post("/orders", { lines: [{ productId: 3, quantity: 1 }] }, { "x-user-id": userId });
    return ((await res.json()) as { data: { id: number } }).data.id;
  };
  const credit = async (userId: string) => {
    const { db } = await import("../src/db");
    return db.users.find((u) => u.id === userId)?.credit;
  };

  it("credits the referrer only once when the same webhook is delivered twice", async () => {
    const id = await placeOrder("u_bob");
    expect((await pay(id, "pay_1")).status).toBe(200);
    expect((await pay(id, "pay_1")).status).toBe(200);
    expect(await credit("u_alice")).toBe("5.00");
  });

  it("credits the referrer only for the referred customer's first paid order", async () => {
    const first = await placeOrder("u_bob");
    await pay(first, "pay_1");
    const second = await placeOrder("u_bob");
    await pay(second, "pay_2");
    expect(await credit("u_alice")).toBe("5.00");
  });

  it.each([0, -1, 1.5])("rejects an order with quantity %s", async (quantity) => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });
});
