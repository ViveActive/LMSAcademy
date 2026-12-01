"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { parsePeriod } from "@/lib/access-period";

// Toegangsperiode per toegangsniveau opslaan. De database (RLS) controleert opnieuw of je beheerder bent.
export async function saveAccessPeriod(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("group_id") ?? "").slice(0, 200);
  const field = (k: string) => String(fd.get(k) ?? "").slice(0, 20);
  const back = (q: string) => `/beheer/toegang?${q}&open=${encodeURIComponent(id)}#groep-${encodeURIComponent(id)}`;
  const period = parsePeriod(field("access_days"), field("access_from"), field("access_until"));
  if ("error" in period) redirect(back(`fout=${encodeURIComponent(period.error)}`));
  const { error } = await supabase.from("groups").update(period).eq("id", id);
  if (error) throw new Error(`Opslaan lukte niet: ${error.message}`);
  redirect(back("opgeslagen=1"));
}

const back = (id: string, q: string) => `/beheer/toegang?${q}&open=${encodeURIComponent(id)}#groep-${encodeURIComponent(id)}`;
const val = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);

// Lid toevoegen aan een toegangsniveau (maakt het lid aan als het nog niet bestaat).
export async function addMember(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = val(fd, "group_id");
  const { data, error } = await supabase.rpc("admin_add_member", {
    p_group: id, p_email: val(fd, "email", 254), p_first: val(fd, "first_name", 100), p_last: val(fd, "last_name", 100),
  });
  if (error) redirect(back(id, `fout=${encodeURIComponent(error.message.includes("e-mailadres") ? "Dat e-mailadres klopt niet." : `Toevoegen lukte niet: ${error.message}`)}`));
  redirect(back(id, data ? "toegevoegd=1" : "bestond=1"));
}

// Lidmaatschap beëindigen.
export async function endMembership(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = val(fd, "group_id");
  const { error } = await supabase.rpc("admin_end_membership", { p_group: id, p_member: val(fd, "member_id", 300) });
  if (error) throw new Error(`Verwijderen lukte niet: ${error.message}`);
  redirect(back(id, "opgeslagen=1"));
}

// Aanmeldlink aan- of uitzetten; bij de eerste keer aanzetten krijgt de groep een geheime code.
export async function setSignup(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = val(fd, "group_id");
  const open = fd.get("open") === "1";
  const renew = fd.get("renew") === "1";
  const { data: g, error: e1 } = await supabase.from("groups").select("signup_code").eq("id", id).single();
  if (e1) throw new Error(`Ophalen lukte niet: ${e1.message}`);
  const code = !g?.signup_code || renew ? crypto.randomUUID().replace(/-/g, "").slice(0, 12) : g.signup_code;
  const { error } = await supabase.from("groups").update({ signup_open: renew ? true : open, signup_code: code }).eq("id", id);
  if (error) throw new Error(`Opslaan lukte niet: ${error.message}`);
  redirect(back(id, "opgeslagen=1"));
}
