import type { SupabaseClient } from "@supabase/supabase-js";
import type { LessonRow, ModuleRow, ProgressRow } from "./lesson-utils";

// Wat de ingelogde gebruiker mag zien bepaalt de database (RLS); hier alleen ophalen.

export type CourseRow = {
  id: string; name: string; description: string | null; published: boolean; position: number | null; cover_path?: string | null;
  use_modules?: boolean;
};

const LESSON_COLS = "id, module_id, title, position, kind, required, published";

export async function isAdmin(sb: SupabaseClient): Promise<boolean> {
  const { data } = await sb.rpc("is_admin");
  return data === true;
}

export async function listCourses(sb: SupabaseClient): Promise<CourseRow[]> {
  const { data, error } = await sb
    .from("courses")
    .select("id, name, description, published, position, cover_path")
    .eq("source", "academy")
    .eq("hidden", false)
    .order("position", { ascending: true, nullsFirst: false })
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function getCourse(sb: SupabaseClient, id: string) {
  const { data: course, error } = await sb
    .from("courses")
    .select("id, name, description, published, position, use_modules, cover_path")
    .eq("id", id)
    .eq("source", "academy")
    .maybeSingle();
  if (error) throw error;
  if (!course) return null;

  const { data: modules, error: mErr } = await sb
    .from("modules")
    .select("id, name, position, required, cover_path")
    .eq("course_id", id)
    .order("position", { ascending: true, nullsFirst: false });
  if (mErr) throw mErr;

  const moduleIds = (modules ?? []).map((m) => m.id);
  const { data: lessons, error: lErr } = moduleIds.length
    ? await sb.from("lessons").select(`${LESSON_COLS}, file_path`).in("module_id", moduleIds).order("position")
    : { data: [], error: null };
  if (lErr) throw lErr;

  return { course: course as CourseRow, modules: (modules ?? []) as ModuleRow[], lessons: (lessons ?? []) as LessonRow[] };
}

export async function getLesson(sb: SupabaseClient, id: string) {
  const { data, error } = await sb
    .from("lessons")
    .select(`${LESSON_COLS}, body, video_id, file_path, modules!inner(id, name, course_id, cover_path)`)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as
    | (LessonRow & {
        body: string | null;
        video_id: string | null;
        file_path: string | null;
        modules: { id: string; name: string; course_id: string; cover_path: string | null };
      })
    | null;
}

// Eigen voortgang (RLS laat alleen eigen rijen zien; beheerders zonder lidmaatschap hebben er geen).
export async function myProgress(sb: SupabaseClient, lessonIds: string[]): Promise<ProgressRow[]> {
  if (lessonIds.length === 0) return [];
  const { data: me } = await sb.rpc("current_member_id");
  if (!me) return [];
  const { data, error } = await sb
    .from("lesson_progress")
    .select("lesson_id, completed_at")
    .eq("member_id", me)
    .in("lesson_id", lessonIds);
  if (error) throw error;
  return data ?? [];
}

export async function myCourseProgress(sb: SupabaseClient) {
  const { data: me } = await sb.rpc("current_member_id");
  if (!me) return new Map<string, { started_at: string | null; completed_at: string | null }>();
  const { data } = await sb.from("course_progress").select("course_id, started_at, completed_at").eq("member_id", me);
  return new Map((data ?? []).map((r) => [r.course_id as string, r]));
}

// Tijdelijke links voor omslagfoto's (privé-bucket). Ontbrekende of ontoegankelijke foto's worden overgeslagen.
export async function coverUrls(sb: SupabaseClient, courses: CourseRow[]): Promise<Map<string, string>> {
  const paths = courses.flatMap((c) => (c.cover_path ? [c.cover_path] : []));
  const out = new Map<string, string>();
  if (!paths.length) return out;
  const { data } = await sb.storage.from("lesstof").createSignedUrls(paths, 60 * 60);
  for (const r of data ?? []) if (r.path && r.signedUrl) out.set(r.path, r.signedUrl);
  return out;
}

// Tijdelijke links (1 uur) voor een lijst paden in de privé-bucket.
export async function signedUrls(sb: SupabaseClient, paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => !!p))];
  const out = new Map<string, string>();
  if (!list.length) return out;
  const { data } = await sb.storage.from("lesstof").createSignedUrls(list, 60 * 60);
  for (const r of data ?? []) if (r.path && r.signedUrl) out.set(r.path, r.signedUrl);
  return out;
}
