import { test } from "node:test";
import assert from "node:assert/strict";
import { lessonFilePath, nextPosition, slugId, swapTarget } from "../web/lib/admin-utils.ts";

test("slugId maakt een leesbare id", () => {
  assert.equal(slugId("Mastertrainer Basis: Didactiek", "ab12"), "mastertrainer-basis-didactiek-ab12");
  assert.equal(slugId("Één café", "x"), "een-cafe-x");
  assert.equal(slugId("!!!", "x"), "item-x");
  assert.ok(slugId("a".repeat(80), "x").length <= 42);
});

test("lessonFilePath geeft een veilig pdf-pad", () => {
  assert.equal(lessonFilePath("L1", "Hand-out week 1.PDF", 5), "lessen/L1/hand-out-week-1-5.pdf");
  assert.equal(lessonFilePath("L1", "../../geheim", 5), "lessen/L1/geheim-5.pdf");
  assert.equal(lessonFilePath("L1", "###.pdf", 5), "lessen/L1/bestand-5.pdf");
});

test("nextPosition zet achteraan", () => {
  assert.equal(nextPosition([]), 1);
  assert.equal(nextPosition([1, null, 4]), 5);
});

test("swapTarget vindt de buur", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.equal(swapTarget(items, "b", "op")?.id, "a");
  assert.equal(swapTarget(items, "b", "neer")?.id, "c");
  assert.equal(swapTarget(items, "a", "op"), null);
  assert.equal(swapTarget(items, "c", "neer"), null);
  assert.equal(swapTarget(items, "x", "op"), null);
});
