import type { SupabaseClient } from "@supabase/supabase-js";

// Teksten en foto van de inlogpagina (Beheer > Inlogpagina).
export type LoginContent = { title: string; tagline: string; points: string[]; pill: string; photoUrl: string | null; photoPath: string };

export const LOGIN_DEFAULTS = {
  login_title: "Mastertrainer Academy",
  login_tagline: "Knowledge - Skills - Results",
  login_points: "Elearning\nCertification\nUpdates & Webinars",
  login_pill: "Be updated, prepared and certified.",
  login_photo: "",
};

export function splitPoints(text: string): string[] {
  return text.split(/\r?\n/).map((p) => p.trim()).filter(Boolean).slice(0, 8);
}

export async function loginContent(sb: SupabaseClient): Promise<LoginContent> {
  const { data } = await sb.from("site_content").select("key, value");
  const v: Record<string, string> = { ...LOGIN_DEFAULTS };
  for (const r of data ?? []) v[r.key as string] = r.value as string;
  const photoPath = v.login_photo ?? "";
  return {
    title: v.login_title,
    tagline: v.login_tagline,
    points: splitPoints(v.login_points),
    pill: v.login_pill,
    photoPath,
    photoUrl: photoPath ? sb.storage.from("publiek").getPublicUrl(photoPath).data.publicUrl : null,
  };
}
