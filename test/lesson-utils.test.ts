import { test } from "node:test";
import assert from "node:assert/strict";
import { nextLesson, orderLessons, paragraphs, progressPct, videoEmbedUrl, type LessonRow } from "../web/lib/lesson-utils.ts";

const L = (id: string, module_id: string, position: number, extra: Partial<LessonRow> = {}): LessonRow => ({
  id, module_id, position, title: id, kind: "tekst", required: true, published: true, ...extra,
});

test("video: Bunny-id, YouTube, Vimeo en onbekende links", () => {
  const bunny = "0f8e1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b";
  assert.equal(videoEmbedUrl(bunny, "12345"), `https://iframe.mediadelivery.net/embed/12345/${bunny}`);
  assert.equal(videoEmbedUrl(bunny, ""), null);
  assert.equal(videoEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ", ""), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1");
  assert.equal(videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ", ""), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1");
  assert.equal(videoEmbedUrl("https://vimeo.com/76979871", ""), "https://player.vimeo.com/video/76979871?title=0&byline=0&portrait=0&dnt=1");
  assert.equal(videoEmbedUrl("https://evil.example/x", ""), null);
  assert.equal(videoEmbedUrl("javascript:alert(1)", ""), null);
  assert.equal(videoEmbedUrl(null, "1"), null);
});

test("lestekst in alinea's", () => {
  assert.deepEqual(paragraphs("Eerste regel\nTweede regel\n\n\nNieuwe alinea\n"), [["Eerste regel", "Tweede regel"], ["Nieuwe alinea"]]);
  assert.deepEqual(paragraphs(null), []);
  assert.deepEqual(paragraphs("  \n\n "), []);
});

test("volgorde en volgende les over modules heen", () => {
  const modules = [{ id: "m2", name: "B", position: 2, required: true }, { id: "m1", name: "A", position: 1, required: true }];
  const ordered = orderLessons(modules, [L("b1", "m2", 1), L("a2", "m1", 2), L("a1", "m1", 1), L("x", "onbekend", 1)]);
  assert.deepEqual(ordered.map((l) => l.id), ["a1", "a2", "b1"]);
  assert.equal(nextLesson(ordered, "a2")?.id, "b1");
  assert.equal(nextLesson(ordered, "b1"), null);
});

test("voortgang telt alleen verplichte, gepubliceerde lessen", () => {
  const lessons = [L("a", "m", 1), L("b", "m", 2), L("opt", "m", 3, { required: false }), L("concept", "m", 4, { published: false })];
  assert.equal(progressPct(lessons, [{ lesson_id: "a", completed_at: "2026-11-30" }, { lesson_id: "opt", completed_at: "2026-11-30" }]), 50);
  assert.equal(progressPct(lessons, [{ lesson_id: "b", completed_at: null }]), 0);
  assert.equal(progressPct([], []), 0);
});

test("bodyBlocks herkent afbeeldingen van deze les", async () => {
  const { bodyBlocks } = await import("../web/lib/lesson-utils.ts");
  const L = "00000000-0000-0000-0000-000000000001";
  const blocks = bodyBlocks(
    `Intro\n\n![Squat van opzij](lessen/${L}/squat-1.jpg)\n\n![x](lessen/andere-les/a.jpg)\n\n![x](lessen/${L}/../b.jpg)\n\nTekst ![inline](lessen/${L}/c.png)`,
    L,
  );
  assert.deepEqual(blocks.map((b) => b.type), ["p", "img", "p", "p", "p"]);
  assert.deepEqual(blocks[1], { type: "img", path: `lessen/${L}/squat-1.jpg`, alt: "Squat van opzij" });
  const audio = bodyBlocks(`![Uitleg ademhaling](lessen/${L}/adem-1.mp3)\n\n![x](lessen/${L}/script.pdf)`, L);
  assert.deepEqual(audio.map((b) => b.type), ["audio", "p"]);
});

test("soort les volgt uit de inhoud", async () => {
  const { lessonKindFor } = await import("../web/lib/lesson-utils.ts");
  assert.equal(lessonKindFor("https://youtu.be/abcdefgh", "lessen/x/a.pdf"), "video");
  assert.equal(lessonKindFor(null, "lessen/x/a.PDF"), "pdf");
  assert.equal(lessonKindFor("", "lessen/x/a.png"), "afbeelding");
  assert.equal(lessonKindFor(null, "lessen/x/a.mp3"), "audio");
  assert.equal(lessonKindFor(null, null), "tekst");
});
