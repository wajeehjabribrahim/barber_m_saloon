import { test } from "node:test";
import assert from "node:assert/strict";
import { durationField, readDurations } from "../src/lib/durations";
import { estimateQueue, orderKey, OVERRUN_MINUTES, waitRange } from "../src/lib/estimate";
import { allow } from "../src/lib/rate-limit";
import { matchCustomers } from "../src/lib/search";
import { nextTicketNumber } from "../src/lib/tickets";

const now = new Date("2026-12-02T10:00:00Z");
const inMinutes = (m: number) => new Date(now.getTime() + m * 60_000);
const queue = [{ id: "a", durationMinutes: 30 }, { id: "b", durationMinutes: 15 }, { id: "c", durationMinutes: 20 }];

test("first in line has no wait, others add durations and buffer", () => {
  const e = estimateQueue(queue, 5, now);
  assert.deepEqual(e.get("a"), { peopleAhead: 0, waitMinutes: 0 });
  assert.deepEqual(e.get("b"), { peopleAhead: 1, waitMinutes: 35 });
  assert.deepEqual(e.get("c"), { peopleAhead: 2, waitMinutes: 50 });
});

test("an appointment never waits less than the time until it is booked", () => {
  const e = estimateQueue([queue[0], { ...queue[1], notBefore: inMinutes(120) }, queue[2]], 0, now);
  assert.equal(e.get("b")!.waitMinutes, 120);
  assert.equal(e.get("c")!.waitMinutes, 135);
});

test("manual order changes the estimate", () => {
  const e = estimateQueue([queue[1], queue[0]], 0, now);
  assert.equal(e.get("a")!.waitMinutes, 15);
});

test("tickets sort by expected time until moved manually", () => {
  const day = new Date("2026-12-02T00:00:00Z");
  const walkIn = orderKey(0, now, day);
  assert.ok(walkIn < orderKey(0, inMinutes(60), day));
  assert.equal(orderKey(walkIn, inMinutes(60), day), walkIn);
});

test("wording is a range", () => {
  assert.equal(waitRange(0), "دورك التالي");
  assert.equal(waitRange(7), "أقل من 10 دقائق");
  assert.equal(waitRange(33), "حوالي 30–40 دقيقة");
});

test("rate limiter blocks after the limit and resets", () => {
  for (let i = 0; i < 3; i++) assert.equal(allow("k", 3, 1000, 0), true);
  assert.equal(allow("k", 3, 1000, 10), false);
  assert.equal(allow("k", 3, 1000, 2000), true);
});

test("customer search matches name variants and phone digits", () => {
  const list = [
    { id: "1", name: "أحمد خليل", phone: "0599123456" },
    { id: "2", name: "حمزة", phone: "+972598000111" },
    { id: "3", name: "سامي", phone: null },
  ];
  const ids = (q: string) => matchCustomers(list, q).map((c) => c.id);
  assert.deepEqual(ids("احمد"), ["1"]);
  assert.deepEqual(ids("خليل أحمد"), ["1"]);
  assert.deepEqual(ids("حمزه"), ["2"]);
  assert.deepEqual(ids("0598"), ["2"]);
  assert.deepEqual(ids("123 456"), ["1"]);
  assert.deepEqual(ids("٠٥٩٩"), ["1"]);
  assert.deepEqual(ids(""), []);
});

test("ticket numbers are four random digits and avoid ones used that day", async () => {
  const used: { ticketNumber: string }[] = [];
  const tx = { queueTicket: { findMany: async () => used } } as unknown as Parameters<typeof nextTicketNumber>[0];
  for (let i = 0; i < 200; i++) used.push({ ticketNumber: await nextTicketNumber(tx, now) });
  assert.ok(used.every((t) => /^BF-[1-9]\d{3}$/.test(t.ticketNumber)));
  assert.equal(new Set(used.map((t) => t.ticketNumber)).size, used.length);
});

test("a started haircut counts down for the people behind", () => {
  const started = { ...queue[0], startedAt: inMinutes(-10), notBefore: inMinutes(60) };
  const e = estimateQueue([started, queue[1], queue[2]], 5, now);
  assert.deepEqual(e.get("a"), { peopleAhead: 0, waitMinutes: 0, remainingMinutes: 20 });
  assert.equal(e.get("b")!.waitMinutes, 25);
  assert.equal(e.get("c")!.waitMinutes, 40);
});

test("an overrunning haircut still counts a few minutes", () => {
  const e = estimateQueue([{ ...queue[0], startedAt: inMinutes(-90) }, queue[1]], 0, now);
  assert.equal(e.get("b")!.waitMinutes, OVERRUN_MINUTES);
});

test("edited haircut length is read per service and validated", () => {
  const items = [{ id: "x", durationMinutes: 30, quantity: 1 }, { id: "y", durationMinutes: 10, quantity: 2 }];
  const form = new FormData();
  form.set(durationField("x"), "45");
  assert.deepEqual(readDurations(form, items), { changes: [{ id: "x", durationMinutes: 45 }], total: 65 });
  form.set(durationField("x"), "0");
  assert.equal(readDurations(form, items), null);
});
