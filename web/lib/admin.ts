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
