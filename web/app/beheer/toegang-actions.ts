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
