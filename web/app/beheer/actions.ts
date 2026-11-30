"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { nextPosition, slugId, swapTarget } from "@/lib/admin-utils";
import { lessonKindFor } from "@/lib/lesson-utils";

// Alle beheeracties. requireAdmin stuurt niet-beheerders weg; de database (RLS) controleert het opnieuw.

const UUID = /^[0-9a-f-]{36}$/i;

function text(fd: FormData, key: string, max = 200): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}
function optText(fd: FormData, key: string, max = 20000): string | null {
  const v = text(fd, key, max);
  return v === "" ? null : v;
}
function check(fd: FormData, key: string): boolean {
  return fd.get(key) === "on";
}
function suffix(): string {
  return crypto.randomUUID().slice(0, 6);
}
function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what} lukte niet${error ? `: ${error.message}` : ""}`);
}
const courseUrl = (id: string) => `/beheer/opleiding/${encodeURIComponent(id)}`;

// Opleidingen ---------------------------------------------------------------

export async function createCourse(fd: FormData) {
  const { supabase } = await requireAdmin();
  const name = text(fd, "name");
  if (!name) throw new Error("Geef de opleiding een naam");
  const { data: all } = await supabase.from("courses").select("position").eq("source", "academy");
  const id = slugId(name, suffix());
  const { error } = await supabase.from("courses").insert({
    id, name, source: "academy", published: false, position: nextPosition((all ?? []).map((c) => c.position)),
  });
  if (error) fail("Opleiding aanmaken", error);
  redirect(courseUrl(id));
}

export async function updateCourse(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "course_id");
  const name = text(fd, "name");
  if (!name) throw new Error("Geef de opleiding een naam");
  const cover = optText(fd, "cover_path", 300);
  if (cover && !cover.startsWith(`opleidingen/${id}/`)) throw new Error("Ongeldige omslagfoto");
  const { error } = await supabase.from("courses").update({
    name,
    description: optText(fd, "description", 2000),
    cover_path: cover,
    published: check(fd, "published"),
    hidden: check(fd, "hidden"),
    use_modules: fd.get("opbouw") !== "lessen",
  }).eq("id", id).eq("source", "academy");
  if (error) fail("Opslaan", error);
  redirect(`${courseUrl(id)}?opgeslagen=1`);
}

// Volgorde van de opleidingen in de lijst en de tegels.
export async function moveCourse(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "course_id");
  const dir = fd.get("dir") === "op" ? "op" : "neer";
  const { data: rows } = await supabase.from("courses").select("id, position").eq("source", "academy")
    .order("position", { ascending: true, nullsFirst: false }).order("name");
  const list = (rows ?? []).map((c, i) => ({ id: c.id as string, position: i + 1 }));
  const other = swapTarget(list, id, dir);
  if (other) {
    const me = list.find((c) => c.id === id)!;
    [me.position, other.position] = [other.position, me.position];
  }
  for (const c of list) {
    const r = await supabase.from("courses").update({ position: c.position }).eq("id", c.id);
    if (r.error) fail("Volgorde opslaan", r.error);
  }
  redirect("/beheer");
}

// Welke groepen de opleiding zien.
export async function setCourseAccess(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "course_id");
  const wanted = new Set(fd.getAll("group_id").map(String));
  const { data: current, error } = await supabase.from("course_access").select("group_id").eq("course_id", id);
  if (error) fail("Toegang ophalen", error);
  const have = new Set((current ?? []).map((r) => r.group_id as string));
  const add = [...wanted].filter((g) => !have.has(g)).map((group_id) => ({ group_id, course_id: id }));
  const remove = [...have].filter((g) => !wanted.has(g));
  if (add.length) {
    const r = await supabase.from("course_access").insert(add);
    if (r.error) fail("Toegang toevoegen", r.error);
  }
  if (remove.length) {
    const r = await supabase.from("course_access").delete().eq("course_id", id).in("group_id", remove);
    if (r.error) fail("Toegang intrekken", r.error);
  }
  redirect(`${courseUrl(id)}?opgeslagen=1#toegang`);
}

// Modules -------------------------------------------------------------------

export async function createModule(fd: FormData) {
  const { supabase } = await requireAdmin();
  const courseId = text(fd, "course_id");
  const name = text(fd, "name");
  if (!name) throw new Error("Geef de module een naam");
  const { data: mods } = await supabase.from("modules").select("position").eq("course_id", courseId);
  const { error } = await supabase.from("modules").insert({
    id: slugId(name, suffix()), course_id: courseId, name, source: "academy",
    position: nextPosition((mods ?? []).map((m) => m.position)),
  });
  if (error) fail("Module aanmaken", error);
  redirect(courseUrl(courseId));
}

export async function updateModule(fd: FormData) {
  const { supabase } = await requireAdmin();
  const courseId = text(fd, "course_id");
  const name = text(fd, "name");
  if (!name) throw new Error("Geef de module een naam");
  const moduleId = text(fd, "module_id");
  const cover = optText(fd, "cover_path", 300);
  if (cover && !cover.startsWith(`modules/${moduleId}/`)) throw new Error("Ongeldige modulefoto");
  const { error } = await supabase.from("modules")
    .update({ name, required: check(fd, "required"), cover_path: cover })
    .eq("id", moduleId).eq("course_id", courseId);
  if (error) fail("Module opslaan", error);
  redirect(courseUrl(courseId));
}

export async function deleteModule(fd: FormData) {
  const { supabase } = await requireAdmin();
  const courseId = text(fd, "course_id");
  const moduleId = text(fd, "module_id");
  const { count } = await supabase.from("lessons").select("id", { count: "exact", head: true }).eq("module_id", moduleId);
  if (count) throw new Error("Verwijder eerst de lessen in deze module");
  const { error } = await supabase.from("modules").delete().eq("id", moduleId).eq("source", "academy");
  if (error) fail("Module verwijderen", error);
  redirect(courseUrl(courseId));
}

export async function moveModule(fd: FormData) {
  const { supabase } = await requireAdmin();
  const courseId = text(fd, "course_id");
  const moduleId = text(fd, "module_id");
  const dir = fd.get("dir") === "op" ? "op" : "neer";
  const { data: mods } = await supabase.from("modules").select("id, position").eq("course_id", courseId)
    .order("position", { ascending: true, nullsFirst: false }).order("name");
  const list = (mods ?? []).map((m, i) => ({ id: m.id as string, position: i + 1 }));
  const other = swapTarget(list, moduleId, dir);
  if (other) {
    const me = list.find((m) => m.id === moduleId)!;
    [me.position, other.position] = [other.position, me.position];
  }
  // Posities opnieuw nummeren, zodat lege of dubbele posities verdwijnen.
  for (const m of list) {
    const r = await supabase.from("modules").update({ position: m.position }).eq("id", m.id);
    if (r.error) fail("Volgorde opslaan", r.error);
  }
  redirect(courseUrl(courseId));
}

// Lessen --------------------------------------------------------------------

// Bij een opleiding zonder modules hangen de lessen onder één module die de deelnemer niet ziet.
async function defaultModule(supabase: Awaited<ReturnType<typeof requireAdmin>>["supabase"], courseId: string) {
  const { data: mods } = await supabase.from("modules").select("id").eq("course_id", courseId)
    .order("position", { ascending: true, nullsFirst: false }).limit(1);
  if (mods?.[0]) return mods[0].id as string;
  const { data: course } = await supabase.from("courses").select("name").eq("id", courseId).maybeSingle();
  if (!course) throw new Error("Opleiding niet gevonden");
  const id = slugId(String(course.name), suffix());
  const { error } = await supabase.from("modules").insert({ id, course_id: courseId, name: course.name, source: "academy", position: 1 });
  if (error) fail("Les aanmaken", error);
  return id;
}

export async function createLesson(fd: FormData) {
  const { supabase } = await requireAdmin();
  const title = text(fd, "title");
  if (!title) throw new Error("Geef de les een titel");
  const moduleId = text(fd, "module_id") || (await defaultModule(supabase, text(fd, "course_id")));
  const { data: rows } = await supabase.from("lessons").select("position").eq("module_id", moduleId);
  const { data, error } = await supabase.from("lessons")
    .insert({ module_id: moduleId, title, kind: "tekst", position: nextPosition((rows ?? []).map((r) => r.position)) })
    .select("id").single();
  if (error || !data) fail("Les aanmaken", error);
  redirect(`/beheer/les/${data.id}`);
}

export async function updateLesson(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "lesson_id");
  if (!UUID.test(id)) throw new Error("Ongeldige les");
  const title = text(fd, "title");
  if (!title) throw new Error("Geef de les een titel");
  const filePath = optText(fd, "file_path", 300);
  if (filePath && !filePath.startsWith(`lessen/${id}/`)) throw new Error("Ongeldig bestand");
  const videoId = optText(fd, "video_id", 300);
  const { error } = await supabase.from("lessons").update({
    title,
    kind: lessonKindFor(videoId, filePath),
    body: optText(fd, "body"),
    video_id: videoId,
    file_path: filePath,
    required: check(fd, "required"),
    published: check(fd, "published"),
  }).eq("id", id);
  if (error) fail("Les opslaan", error);
  redirect(`/beheer/les/${id}?opgeslagen=1`);
}

export async function deleteLesson(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = text(fd, "lesson_id");
  const courseId = text(fd, "course_id");
  if (!UUID.test(id)) throw new Error("Ongeldige les");
  if (fd.get("bevestig") !== "on") throw new Error("Vink eerst aan dat je de les wilt verwijderen");
  const { data: lesson } = await supabase.from("lessons").select("file_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("lessons").delete().eq("id", id);
  if (error) fail("Les verwijderen", error);
  if (lesson?.file_path) await supabase.storage.from("lesstof").remove([lesson.file_path]);
  redirect(courseUrl(courseId));
}

export async function moveLesson(fd: FormData) {
  const { supabase } = await requireAdmin();
  const courseId = text(fd, "course_id");
  const id = text(fd, "lesson_id");
  const dir = fd.get("dir") === "op" ? "op" : "neer";
  const { data: me } = await supabase.from("lessons").select("module_id").eq("id", id).maybeSingle();
  if (!me) throw new Error("Les niet gevonden");
  const { data: rows } = await supabase.from("lessons").select("id, position").eq("module_id", me.module_id)
    .order("position").order("created_at");
  const list = (rows ?? []).map((l, i) => ({ id: l.id as string, position: i + 1 }));
  const other = swapTarget(list, id, dir);
  if (other) {
    const mine = list.find((l) => l.id === id)!;
    [mine.position, other.position] = [other.position, mine.position];
  }
  for (const l of list) {
    const r = await supabase.from("lessons").update({ position: l.position }).eq("id", l.id);
    if (r.error) fail("Volgorde opslaan", r.error);
  }
  redirect(courseUrl(courseId));
}
