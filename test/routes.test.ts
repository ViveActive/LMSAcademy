import { test } from "node:test";
import assert from "node:assert/strict";
import { isPublicPath, safeNext } from "../web/lib/routes.ts";

test("alleen inlogpagina en callback zijn openbaar", () => {
  assert.equal(isPublicPath("/inloggen"), true);
  assert.equal(isPublicPath("/auth/callback"), true);
  assert.equal(isPublicPath("/opleidingen"), false);
  assert.equal(isPublicPath("/inloggen-nep"), false);
  assert.equal(isPublicPath("/"), false);
});

test("na inloggen alleen naar interne paden", () => {
  assert.equal(safeNext("/wachtwoord"), "/wachtwoord");
  assert.equal(safeNext(null), "/opleidingen");
  assert.equal(safeNext("https://evil.example"), "/opleidingen");
  assert.equal(safeNext("//evil.example"), "/opleidingen");
  assert.equal(safeNext("/\\evil.example"), "/opleidingen");
});
