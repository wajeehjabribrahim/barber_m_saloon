import { test } from "node:test";
import assert from "node:assert/strict";
import { mapHref } from "../src/lib/map";

test("a place name becomes a Google Maps search", () => {
  assert.equal(mapHref(" معصرة مناجل الحديثة "), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("معصرة مناجل الحديثة")}`);
  assert.equal(mapHref(""), null);
  assert.equal(mapHref(null), null);
});

test("only real Google Maps links are used as links", () => {
  assert.equal(mapHref("https://maps.app.goo.gl/abc123"), "https://maps.app.goo.gl/abc123");
  assert.equal(mapHref("https://www.google.com/maps/place/x"), "https://www.google.com/maps/place/x");
  for (const other of ["javascript:alert(1)", "https://evil.example/maps", "https://maps.app.goo.gl.evil.example/x"]) {
    assert.ok(mapHref(other)!.startsWith("https://www.google.com/maps/search/?api=1&query="));
  }
});
