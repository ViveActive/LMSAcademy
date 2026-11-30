import { test } from "node:test";
import assert from "node:assert/strict";
import { initials, isEmoji, postMediaPath, postTime, summarizeReactions } from "../web/lib/community-utils.ts";

const C = "00000000-0000-0000-0000-0000000000c1";
const U = "11111111-1111-1111-1111-111111111111";

test("postMediaPath accepteert alleen de eigen map van dit kanaal", () => {
  assert.equal(postMediaPath(`kanalen/${C}/${U}/foto-1.jpg`, C, U), "afbeelding");
  assert.equal(postMediaPath(`kanalen/${C}/${U}/clip.MP4`, C, U), "video");
  assert.equal(postMediaPath(`kanalen/${C}/${U}/memo.m4a`, C, U), "audio");
  assert.equal(postMediaPath(`kanalen/${C}/22222222-2222-2222-2222-222222222222/foto.jpg`, C, U), null);
  assert.equal(postMediaPath(`lessen/${C}/${U}/foto.jpg`, C, U), null);
  assert.equal(postMediaPath(`kanalen/${C}/${U}/../x.jpg`, C, U), null);
  assert.equal(postMediaPath(`kanalen/${C}/${U}/script.exe`, C, U), null);
});

test("summarizeReactions telt per emoji en markeert de eigen", () => {
  const m = summarizeReactions([
    { post_id: "p", user_id: U, emoji: "🔥" },
    { post_id: "p", user_id: "x", emoji: "👍" },
    { post_id: "p", user_id: U, emoji: "👍" },
    { post_id: "p", user_id: "x", emoji: "💩" },
  ], U);
  assert.deepEqual(m.get("p"), [
    { emoji: "👍", count: 2, mine: true },
    { emoji: "🔥", count: 1, mine: true },
  ]);
});

test("isEmoji kent alleen de vaste set", () => {
  assert.ok(isEmoji("❤️"));
  assert.ok(!isEmoji("💩"));
});

test("postTime", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.equal(postTime("2026-12-01T11:59:40Z", now), "zojuist");
  assert.equal(postTime("2026-12-01T11:55:00Z", now), "5 min geleden");
  assert.equal(postTime("2026-12-01T09:00:00Z", now), "3 uur geleden");
  assert.match(postTime("2026-11-28T09:00:00Z", now), /28 nov/);
});

test("initials", () => {
  assert.equal(initials("Eva Jansen"), "EJ");
  assert.equal(initials("Maarten van der Schaap"), "MS");
  assert.equal(initials("finn"), "F");
  assert.equal(initials(""), "?");
});
