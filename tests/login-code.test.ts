import { test } from "node:test";
import assert from "node:assert/strict";
import { hashCode, newCode, normalizeCode } from "../src/lib/login-code";
import { allow, forget } from "../src/lib/rate-limit";

test("sign-in codes are six digits", () => {
  for (let i = 0; i < 500; i++) assert.match(newCode(), /^\d{6}$/);
});

test("codes typed with Arabic digits or spaces are accepted", () => {
  assert.equal(normalizeCode("١٢٣ ٤٥٦"), "123456");
  assert.equal(normalizeCode("۰۱۲ 789"), "012789");
});

test("a stored hash depends on the user, the code and the secret", () => {
  const h = hashCode("u1", "123456", "s");
  assert.notEqual(h, hashCode("u2", "123456", "s"));
  assert.notEqual(h, hashCode("u1", "123457", "s"));
  assert.notEqual(h, hashCode("u1", "123456", "t"));
});

test("a successful sign-in clears the failed attempts", () => {
  for (let i = 0; i < 10; i++) assert.equal(allow("login:x", 10, 60_000), true);
  assert.equal(allow("login:x", 10, 60_000), false);
  forget("login:x");
  assert.equal(allow("login:x", 10, 60_000), true);
});
