import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "./user";
import { isAdmin } from "./academy";
import type { LessonKind } from "./lesson-utils";

// Alleen beheerders; anderen gaan terug naar hun opleidingen.
// De database controleert dit ook (RLS), dit is alleen voor de juiste pagina.
export async function requireAdmin() {
  const user = await requireUser();
  if (!(await isAdmin(user.supabase))) redirect("/opleidingen");
  return user;
}

export type AdminCourse = {
  id: string;
  name: string;
  description: string | null;
  published: boolean;
  hidden: boolean;
  position: number | null;
  cover_path: string | null;
  use_modules: boolean;
};
export type AdminModule = { id: string; name: string; position: number | null; required: boolean; cover_path: string | null };
export type AdminLesson = {
  id: string;
  module_id: string;
  title: string;
  position: number;
  kind: LessonKind;
  body: string | null;
  video_id: string | null;
  file_path: string | null;
  required: boolean;
  published: boolean;
};

const COURSE_COLS = "id, name, description, published, hidden, position, cover_path, use_modules";
const LESSON_COLS = "id, module_id, title, position, kind, body, video_id, file_path, required, published";

export async function adminCourses(sb: SupabaseClient): Promise<AdminCourse[]> {
  const { data, error } = await sb
    .from("courses")
    .select(COURSE_COLS)
    .eq("source", "academy")
    .order("position", { ascending: true, nullsFirst: false })
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function adminCourse(sb: SupabaseClient, id: string) {
  const { data: course, error } = await sb.from("courses").select(COURSE_COLS).eq("id", id).eq("source", "academy").maybeSingle();
  if (error) throw error;
  if (!course) return null;

  const [mods, groups, access] = await Promise.all([
    sb.from("modules").select("id, name, position, required, cover_path").eq("course_id", id)
      .order("position", { ascending: true, nullsFirst: false }).order("name"),
    sb.from("groups").select("id, name").eq("hidden", false).order("name"),
    sb.from("course_access").select("group_id").eq("course_id", id),
  ]);
  if (mods.error) throw mods.error;
  if (groups.error) throw groups.error;
  if (access.error) throw access.error;

  const moduleIds = (mods.data ?? []).map((m) => m.id);
  const lessons = moduleIds.length
    ? await sb.from("lessons").select(LESSON_COLS).in("module_id", moduleIds).order("position").order("created_at")
    : { data: [], error: null };
  if (lessons.error) throw lessons.error;

  return {
    course: course as AdminCourse,
    modules: (mods.data ?? []) as AdminModule[],
    lessons: (lessons.data ?? []) as AdminLesson[],
    groups: (groups.data ?? []) as { id: string; name: string }[],
    access: new Set((access.data ?? []).map((a) => a.group_id as string)),
  };
}

export async function adminLesson(sb: SupabaseClient, id: string) {
  const { data, error } = await sb
    .from("lessons")
    .select(`${LESSON_COLS}, modules!inner(id, name, course_id)`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as (AdminLesson & { modules: { id: string; name: string; course_id: string } }) | null;
}

// Toetsen ------------------------------------------------------------------

export type AdminExam = { id: string; course_id: string; title: string; intro: string | null; pass_pct: number; published: boolean };
export type AdminOption = { id: string; question_id: string; position: number; label: string; image_path: string | null; correct: boolean };
export type AdminQuestion = { id: string; position: number; kind: "meerkeuze" | "waar_onwaar"; prompt: string; image_path: string | null; options: AdminOption[] };
export type AdminAttempt = {
  id: string; submitted_at: string; score_pct: number; passed: boolean;
  members: { first_name: string | null; last_name: string | null; email: string | null } | null;
};

export async function adminExamForCourse(sb: SupabaseClient, courseId: string) {
  const { data } = await sb.from("exams").select("id, title, published, pass_pct").eq("course_id", courseId).maybeSingle();
  return data as { id: string; title: string; published: boolean; pass_pct: number } | null;
}

export async function adminExam(sb: SupabaseClient, id: string) {
  const { data: exam } = await sb.from("exams").select("id, course_id, title, intro, pass_pct, published").eq("id", id).maybeSingle();
  if (!exam) return null;
  const [course, qs, atts] = await Promise.all([
    sb.from("courses").select("id, name").eq("id", exam.course_id).maybeSingle(),
    sb.from("exam_questions").select("id, position, kind, prompt, image_path").eq("exam_id", id).order("position").order("id"),
    sb.from("exam_attempts").select("id, submitted_at, score_pct, passed, members(first_name, last_name, email)")
      .eq("exam_id", id).order("submitted_at", { ascending: false }).limit(200),
  ]);
  const qIds = (qs.data ?? []).map((q) => q.id);
  const { data: opts } = qIds.length
    ? await sb.from("exam_options").select("id, question_id, position, label, image_path, correct").in("question_id", qIds).order("position")
    : { data: [] as AdminOption[] };
  const questions = (qs.data ?? []).map((q) => ({
    ...q, options: (opts ?? []).filter((o) => o.question_id === q.id),
  })) as AdminQuestion[];
  return {
    exam: exam as AdminExam,
    course: course.data as { id: string; name: string } | null,
    questions,
    attempts: (atts.data ?? []) as unknown as AdminAttempt[],
  };
}
