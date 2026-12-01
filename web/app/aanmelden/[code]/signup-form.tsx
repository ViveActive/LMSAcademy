"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup, type SignupState } from "./actions";

export default function SignupForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signup, null);
  if (state?.ok) {
    return (
      <>
        <p className="msg ok" role="status">{state.message}</p>
        <p className="note"><Link href="/inloggen">Naar de inlogpagina</Link></p>
      </>
    );
  }
  return (
    <form action={action}>
      <input type="hidden" name="code" value={code} />
      <label htmlFor="first_name">Voornaam</label>
      <input id="first_name" name="first_name" required maxLength={100} autoComplete="given-name" />
      <label htmlFor="last_name">Achternaam</label>
      <input id="last_name" name="last_name" maxLength={100} autoComplete="family-name" />
      <label htmlFor="email">E-mailadres</label>
      <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
      <button type="submit" disabled={pending}>{pending ? "Bezig…" : "Aanmelden"}</button>
      {state && !state.ok && <p className="msg error" role="status">{state.message}</p>}
    </form>
  );
}
