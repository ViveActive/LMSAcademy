"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/routes";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(
    params.get("fout") ? { text: "De inloglink is verlopen of al gebruikt. Vraag een nieuwe aan.", error: true } : null,
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setMsg({ text: "Inloggen lukte niet. Controleer je e-mailadres en wachtwoord.", error: true });
      return;
    }
    router.replace(safeNext(params.get("next")));
    router.refresh();
  }

  async function sendLink() {
    if (!email) {
      setMsg({ text: "Vul eerst je e-mailadres in.", error: true });
      return;
    }
    setBusy(true);
    setMsg(null);
    const supabase = createClient();
    // Alleen leden en beheerders krijgen een link; voor hen mag er bij de eerste keer een account worden aangemaakt.
    const { data: known } = await supabase.rpc("may_request_login", { p_email: email });
    const { error } = !known ? { error: null } : await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/wachtwoord`,
      },
    });
    setBusy(false);
    setMsg(
      error
        ? { text: "Dat lukte niet. Probeer het over een paar minuten opnieuw.", error: true }
        : { text: "Hoort dit adres bij de academy, dan staat er zo een mail klaar. Met de link log je in en kies je een wachtwoord.", error: false },
    );
  }

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="email">E-mail</label>
      <input id="email" type="email" required autoComplete="email" placeholder="naam@voorbeeld.nl" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="password">Wachtwoord</label>
      <input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit" className="login-submit" disabled={busy}>Inloggen</button>
      <p className="login-or"><span>of</span></p>
      <button type="button" className="login-alt" onClick={sendLink} disabled={busy}>
        ✉︎ Stuur me een inloglink
      </button>
      <p className="note login-hint">Eerste keer of wachtwoord vergeten? Vul je e-mail in en vraag een inloglink aan.</p>
      {msg && <p className={msg.error ? "msg error" : "msg"} role="status">{msg.text}</p>}
    </form>
  );
}
