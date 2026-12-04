import { test } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { orderTotal, summarize } from "../src/lib/finance";
import { dayRange, monthRange } from "../src/lib/time";

const d = (v: string) => new Prisma.Decimal(v);

test("order total uses decimal arithmetic", () => {
  assert.equal(orderTotal([{ price: d("0.10"), quantity: 1 }, { price: d("0.20"), quantity: 1 }]).toString(), "0.3");
  assert.equal(orderTotal([{ price: d("12.50"), quantity: 3 }]).toString(), "37.5");
});

test("summary groups by day and computes net", () => {
  const r = summarize(
    [{ day: "2026-12-01", total: d("30") }, { day: "2026-12-02", total: d("45") }, { day: "2026-12-02", total: d("20") }],
    [{ day: "2026-12-02", amount: d("100") }, { day: "2026-12-03", amount: d("5") }],
  );
  assert.deepEqual(r.rows.map((x) => [x.day, x.count, x.net.toString()]), [["2026-12-03", 0, "-5"], ["2026-12-02", 2, "-35"], ["2026-12-01", 1, "30"]]);
  assert.equal(r.net.toString(), "-10");
  assert.equal(r.count, 3);
});

test("day and month boundaries follow the shop timezone", () => {
  assert.equal(dayRange("2026-12-02", "Asia/Jerusalem").gte.toISOString(), "2026-12-01T22:00:00.000Z");
  const m = monthRange("2026-12", "Asia/Jerusalem");
  assert.equal(m.instants.lt.toISOString(), "2026-12-31T22:00:00.000Z");
  assert.equal(m.dates.lt.toISOString(), "2027-01-01T00:00:00.000Z");
});
