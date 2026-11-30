"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function PasswordForm() {
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pw1.length < 8) return setMsg({ text: "Kies minimaal 8 tekens.", error: true });
    if (pw1 !== pw2) return setMsg({ text: "De wachtwoorden zijn niet gelijk.", error: true });
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password: pw1 });
    setBusy(false);
    setPw1("");
    setPw2("");
    setMsg(error ? { text: "Opslaan lukte niet. Probeer het opnieuw.", error: true } : { text: "Je wachtwoord is opgeslagen.", error: false });
  }

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="pw1">Nieuw wachtwoord</label>
      <input id="pw1" type="password" minLength={8} required autoComplete="new-password" value={pw1} onChange={(e) => setPw1(e.target.value)} />
      <label htmlFor="pw2">Herhaal wachtwoord</label>
      <input id="pw2" type="password" minLength={8} required autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      <button type="submit" disabled={busy}>Opslaan</button>
      {msg && <p className={msg.error ? "msg error" : "msg"} role="status">{msg.text}</p>}
    </form>
  );
}
