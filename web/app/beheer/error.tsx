"use client";

import Link from "next/link";

export default function AdminError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <div className="card">
        <h1>Dat lukte niet</h1>
        <p className="msg error">
          Er ging iets mis bij het opslaan. Controleer of alle velden goed zijn ingevuld en probeer het opnieuw.
          Bij een module met lessen: verwijder eerst de lessen.
        </p>
        {process.env.NODE_ENV !== "production" && <p className="note">{error.message}</p>}
        <p className="lesson-actions">
          <button type="button" onClick={reset}>Opnieuw proberen</button>
          <Link href="/beheer">Terug naar beheer</Link>
        </p>
      </div>
    </main>
  );
}
