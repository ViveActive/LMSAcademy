"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { splitPoints } from "@/lib/site-content";

// Teksten en foto van de inlogpagina opslaan. De database (RLS) controleert opnieuw of je beheerder bent.
export async function saveLoginContent(fd: FormData) {
  const { supabase } = await requireAdmin();
  const val = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const photo = val("login_photo", 300);
  if (photo && !/^inloggen\/[\w.-]+$/.test(photo)) throw new Error("Ongeldige foto");
  const rows = [
    { key: "login_title", value: val("login_title", 120) },
    { key: "login_tagline", value: val("login_tagline", 200) },
    { key: "login_points", value: splitPoints(val("login_points", 1000)).join("\n") },
    { key: "login_pill", value: val("login_pill", 200) },
    { key: "login_photo", value: photo },
  ].map((r) => ({ ...r, updated_at: new Date().toISOString() }));
  const { error } = await supabase.from("site_content").upsert(rows);
  if (error) throw new Error(`Opslaan lukte niet: ${error.message}`);
  redirect("/beheer/inlogpagina?opgeslagen=1");
}
