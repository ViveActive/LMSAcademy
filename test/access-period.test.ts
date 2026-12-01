import { test } from "node:test";
import assert from "node:assert/strict";
import { describePeriod, parsePeriod } from "../web/lib/access-period.ts";

test("parsePeriod: leeg is onbeperkt", () => {
  assert.deepEqual(parsePeriod("", "", ""), { access_days: null, access_from: null, access_until: null });
});
test("parsePeriod: dagen en datums", () => {
  assert.deepEqual(parsePeriod("365", "2027-01-01", "2027-12-31"), { access_days: 365, access_from: "2027-01-01", access_until: "2027-12-31" });
});
test("parsePeriod: fouten", () => {
  assert.ok("error" in parsePeriod("0", "", ""));
  assert.ok("error" in parsePeriod("1.5", "", ""));
  assert.ok("error" in parsePeriod("", "2027-02-30", ""));
  assert.ok("error" in parsePeriod("", "2027-05-01", "2027-04-01"));
});
test("describePeriod", () => {
  assert.equal(describePeriod({ access_days: null, access_from: null, access_until: null }), "Onbeperkt");
  assert.equal(describePeriod({ access_days: 1, access_from: null, access_until: null }), "1 dag");
  assert.match(describePeriod({ access_days: 30, access_from: "2027-01-01", access_until: "2027-12-31" }), /^30 dagen · 1 jan\.? 2027 t\/m 31 dec\.? 2027$/);
});
