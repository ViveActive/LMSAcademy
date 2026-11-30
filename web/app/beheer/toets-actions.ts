"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { nextPosition, swapTarget } from "@/lib/admin-utils";
import { inExamFolder, isUuid, optionsFromForm, type QuestionKind } from "@/lib/exam-utils";

// Beheer van toetsen. requireAdmin stuurt niet-beheerders weg; de database (RLS) controleert het opnieuw.

function text(fd: FormData, key: string, max = 200): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}
function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what} lukte niet${error ? `: ${error.message}` : ""}`);
}
function examId(fd: FormData): string {
  const id = text(fd, "exam_id", 40);
  if (!isUuid(id)) throw new Error("Ongeldige toets");
  return id;
}
const examUrl = (id: string, extra = "") => `/beheer/toets/${id}${extra}`;

export async function createExam(fd: FormData) {
  const { supabase } = await requireAdmin();
  const courseId = text(fd, "course_id");
  const { data, error } = await supabase.from("exams").insert({ course_id: courseId }).select("id").single();
  if (error || !data) fail("Toets aanmaken", error);
  redirect(examUrl(data.id));
}

export async function updateExam(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = examId(fd);
  const pass = Math.round(Number(fd.get("pass_pct")));
  const { error } = await supabase.from("exams").update({
    title: text(fd, "title") || "Eindtoets",
    intro: text(fd, "intro", 4000) || null,
    pass_pct: Number.isFinite(pass) ? Math.min(100, Math.max(0, pass)) : 70,
    published: fd.get("published") === "on",
  }).eq("id", id);
  if (error) fail("Toets opslaan", error);
  redirect(examUrl(id, "?opgeslagen=1"));
}

export async function deleteExam(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = examId(fd);
  const courseId = text(fd, "course_id");
  const { error } = await supabase.from("exams").delete().eq("id", id);
  if (error) fail("Toets verwijderen", error);
  redirect(`/beheer/opleiding/${encodeURIComponent(courseId)}`);
}

export async function createQuestion(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = examId(fd);
  const kind: QuestionKind = fd.get("kind") === "waar_onwaar" ? "waar_onwaar" : "meerkeuze";
  const prompt = text(fd, "prompt", 2000);
  if (!prompt) throw new Error("Typ de vraag");
  const { data: rows } = await supabase.from("exam_questions").select("position").eq("exam_id", id);
  const { data: q, error } = await supabase.from("exam_questions")
    .insert({ exam_id: id, kind, prompt, position: nextPosition((rows ?? []).map((r) => r.position)) })
    .select("id").single();
  if (error || !q) fail("Vraag toevoegen", error);
  if (kind === "waar_onwaar") {
    const { error: oErr } = await supabase.from("exam_options").insert([
      { question_id: q.id, position: 1, label: "Waar", correct: true },
      { question_id: q.id, position: 2, label: "Niet waar", correct: false },
    ]);
    if (oErr) fail("Antwoorden toevoegen", oErr);
  }
  redirect(examUrl(id, `/vraag/${q.id}`));
}

export async function updateQuestion(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = examId(fd);
  const qid = text(fd, "question_id", 40);
  if (!isUuid(qid)) throw new Error("Ongeldige vraag");
  const { data: q } = await supabase.from("exam_questions").select("kind").eq("id", qid).eq("exam_id", id).maybeSingle();
  if (!q) throw new Error("Vraag niet gevonden");

  const prompt = text(fd, "prompt", 2000);
  if (!prompt) throw new Error("Typ de vraag");
  const image = text(fd, "image_path", 300) || null;
  if (!inExamFolder(image, id)) throw new Error("Ongeldige afbeelding");
  const { error } = await supabase.from("exam_questions").update({ prompt, image_path: image }).eq("id", qid);
  if (error) fail("Vraag opslaan", error);

  const options = optionsFromForm(fd, q.kind as QuestionKind, Number(fd.get("rows")) || 0);
  if (options.some((o) => !inExamFolder(o.image_path, id))) throw new Error("Ongeldige afbeelding bij een antwoord");
  const { data: existing } = await supabase.from("exam_options").select("id").eq("question_id", qid);
  const keep = new Set(options.flatMap((o) => (o.id ? [o.id] : [])));
  const gone = (existing ?? []).map((o) => o.id).filter((oid) => !keep.has(oid));
  if (gone.length) {
    const { error: dErr } = await supabase.from("exam_options").delete().in("id", gone);
    if (dErr) fail("Antwoord verwijderen", dErr);
  }
  for (const [i, o] of options.entries()) {
    const row = { question_id: qid, position: i + 1, label: o.label, correct: o.correct, image_path: o.image_path };
    const { error: oErr } = o.id
      ? await supabase.from("exam_options").update(row).eq("id", o.id).eq("question_id", qid)
      : await supabase.from("exam_options").insert(row);
    if (oErr) fail("Antwoord opslaan", oErr);
  }
  redirect(fd.get("next") === "verder" ? examUrl(id, `/vraag/${qid}?opgeslagen=1`) : examUrl(id, "?opgeslagen=1"));
}

export async function deleteQuestion(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = examId(fd);
  const { error } = await supabase.from("exam_questions").delete().eq("id", text(fd, "question_id", 40)).eq("exam_id", id);
  if (error) fail("Vraag verwijderen", error);
  redirect(examUrl(id));
}

export async function moveQuestion(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "course_id", 40); // MoveButtons stuurt de toets-id mee als course_id
  if (!isUuid(id)) throw new Error("Ongeldige toets");
  const qid = text(fd, "question_id", 40);
  const dir = fd.get("dir") === "op" ? "op" : "neer";
  const { data: rows } = await supabase.from("exam_questions").select("id, position").eq("exam_id", id)
    .order("position").order("id");
  const list = (rows ?? []).map((r, i) => ({ id: r.id as string, position: i + 1 }));
  const other = swapTarget(list, qid, dir);
  if (other) {
    const me = list.find((r) => r.id === qid)!;
    for (const r of [{ id: me.id, position: other.position }, { id: other.id, position: me.position }]) {
      const { error } = await supabase.from("exam_questions").update({ position: r.position }).eq("id", r.id);
      if (error) fail("Volgorde aanpassen", error);
    }
  }
  redirect(examUrl(id));
}
