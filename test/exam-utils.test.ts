import { test } from "node:test";
import assert from "node:assert/strict";
import { answersFromForm, formatDateNl, inExamFolder, optionsFromForm } from "../web/lib/exam-utils.ts";

const Q = "00000000-0000-0000-0000-0000000000a1";
const O1 = "00000000-0000-0000-0000-0000000000b1";
const O2 = "00000000-0000-0000-0000-0000000000b2";

test("answersFromForm neemt alleen geldige id's mee", () => {
  const fd = new FormData();
  fd.append(`q_${Q}`, O1);
  fd.append(`q_${Q}`, O2);
  fd.append(`q_${Q}`, "'; drop table");
  assert.deepEqual(answersFromForm(fd, [Q, "geen-uuid"]), { [Q]: [O1, O2] });
});

test("answersFromForm geeft een lege lijst bij een overgeslagen vraag", () => {
  assert.deepEqual(answersFromForm(new FormData(), [Q]), { [Q]: [] });
});

test("optionsFromForm meerkeuze slaat lege rijen over", () => {
  const fd = new FormData();
  fd.set("opt_id_0", O1); fd.set("opt_label_0", "Blauw"); fd.set("opt_correct_0", "on");
  fd.set("opt_label_1", "");
  fd.set("opt_label_2", "Rood");
  const opts = optionsFromForm(fd, "meerkeuze", 3);
  assert.deepEqual(opts, [
    { id: O1, label: "Blauw", correct: true, image_path: null },
    { id: null, label: "Rood", correct: false, image_path: null },
  ]);
});

test("optionsFromForm waar/niet waar volgt het keuzerondje", () => {
  const fd = new FormData();
  fd.set("correct", "niet");
  const opts = optionsFromForm(fd, "waar_onwaar", 2);
  assert.equal(opts.length, 2);
  assert.equal(opts[0].correct, false);
  assert.equal(opts[1].correct, true);
});

test("inExamFolder weigert paden buiten de toets", () => {
  assert.ok(inExamFolder(null, "x"));
  assert.ok(inExamFolder("toetsen/x/a.png", "x"));
  assert.ok(!inExamFolder("toetsen/y/a.png", "x"));
  assert.ok(!inExamFolder("toetsen/x/../y/a.png", "x"));
});

test("formatDateNl", () => {
  assert.equal(formatDateNl("2026-11-25T10:00:00Z"), "25 november 2026");
});
