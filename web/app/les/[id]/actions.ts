"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

// Les afronden. De database controleert login en toegang (complete_lesson).
export async function completeLesson(formData: FormData) {
  const lessonId = String(formData.get("lesson_id") ?? "");
  const nextId = String(formData.get("next_id") ?? "");
  const courseId = String(formData.get("course_id") ?? "");
  if (!UUID.test(lessonId)) throw new Error("Ongeldige les");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/inloggen");

  const { error } = await supabase.rpc("complete_lesson", { p_lesson_id: lessonId });
  if (error) throw new Error("Afronden lukte niet");

  if (UUID.test(nextId)) redirect(`/les/${nextId}`);
  redirect(courseId ? `/opleidingen/${encodeURIComponent(courseId)}` : "/opleidingen");
}
