"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { answersFromForm, isUuid } from "@/lib/exam-utils";

// Toets inleveren. De database controleert toegang, rekent de score uit en geeft bij slagen een certificaat.
export async function submitExam(fd: FormData) {
  const examId = String(fd.get("exam_id") ?? "");
  if (!isUuid(examId)) throw new Error("Ongeldige toets");
  const questionIds = String(fd.get("question_ids") ?? "").split(",");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/inloggen");

  const { data: attempt, error } = await supabase.rpc("submit_exam", {
    p_exam_id: examId, p_answers: answersFromForm(fd, questionIds),
  });
  if (error || !attempt) throw new Error(error?.message.includes("Geen lid") ? "Alleen deelnemers kunnen de toets inleveren." : "Inleveren lukte niet");
  redirect(`/toets/${examId}?poging=${attempt}`);
}
