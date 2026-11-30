import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Haalt de ingelogde gebruiker op, of stuurt naar /inloggen.
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/inloggen");
  return { supabase, email: String(claims.email ?? ""), userId: String(claims.sub ?? "") };
}
