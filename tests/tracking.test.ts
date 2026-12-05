import { test } from "node:test";
import assert from "node:assert/strict";
import { trackingState } from "../src/lib/tracking";

const day = (d: number) => new Date(Date.UTC(2026, 0, d));
const today = day(10);

test("waiting tickets are followed", () => {
  assert.equal(trackingState("WAITING", today, today), "live");
  assert.equal(trackingState("BOOKED", day(11), today), "upcoming");
});

test("tracking closes once service starts or the ticket ends", () => {
  assert.equal(trackingState("IN_SERVICE", today, today), "started");
  assert.equal(trackingState("COMPLETED", today, today), "completed");
  assert.equal(trackingState("CANCELLED", today, today), "cancelled");
  assert.equal(trackingState("NO_SHOW", today, today), "cancelled");
});

test("old tickets expire but keep their final result", () => {
  assert.equal(trackingState("WAITING", day(9), today), "expired");
  assert.equal(trackingState("IN_SERVICE", day(9), today), "expired");
  assert.equal(trackingState("COMPLETED", day(9), today), "completed");
});
