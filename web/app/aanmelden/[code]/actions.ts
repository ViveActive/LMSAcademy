"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type SignupState = { ok: boolean; message: string } | null;

// Aanmelden via de link van een groep: lid worden en meteen een inloglink krijgen.
export async function signup(_prev: SignupState, fd: FormData): Promise<SignupState> {
  const field = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const code = field("code", 64);
  const email = field("email", 254).toLowerCase();
  const supabase = await createClient();
  const { error } = await supabase.rpc("signup_join", {
    p_code: code, p_email: email, p_first: field("first_name", 100), p_last: field("last_name", 100),
  });
  if (error) {
    const known = ["Ongeldig e-mailadres", "Vul je voornaam in", "Deze aanmeldlink werkt niet (meer)"];
    return { ok: false, message: known.find((k) => error.message.includes(k)) ?? "Aanmelden lukte niet. Probeer het later opnieuw." };
  }
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const mail = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${origin}/auth/callback?next=/wachtwoord` },
  });
  if (mail.error) {
    return { ok: true, message: "Je bent aangemeld. De inlogmail kon nu niet worden verstuurd: vraag hem over een paar minuten aan via de inlogpagina." };
  }
  return { ok: true, message: "Je bent aangemeld! Check je mail: met de link log je in en kies je een wachtwoord." };
}
