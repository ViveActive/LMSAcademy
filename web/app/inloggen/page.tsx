import Image from "next/image";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { loginContent } from "@/lib/site-content";
import LoginForm from "./login-form";

export const instant = false;
export const metadata = { title: "Inloggen · Mastertrainer Academy" };

// Inlogpagina: sfeerfoto met de belofte van de academy links, inlogkaart rechts.
// Teksten en foto zijn aan te passen in Beheer > Inlogpagina.
export default async function LoginPage() {
  const c = await loginContent(await createClient());
  // Geen eigen foto geüpload in Beheer > Inlogpagina? Dan de standaardfoto.
  const photo = c.photoUrl ?? "/login-achtergrond.jpg";
  const bg = { backgroundImage: `linear-gradient(90deg, rgba(10,16,24,.78), rgba(10,16,24,.35) 60%, rgba(10,16,24,.55)), url("${photo}")` };
  return (
    <div className="login-hero" style={bg}>
      <section className="login-intro">
        {c.title && <h1>{c.title}</h1>}
        {c.tagline && <p className="login-tagline">{c.tagline}</p>}
        {c.points.length > 0 && <ul className="login-usps">{c.points.map((p) => <li key={p}>{p}</li>)}</ul>}
        {c.pill && <p className="login-pill">{c.pill}</p>}
      </section>

      <section className="login-card">
        <header className="login-card-head">
          <Image src="/logo.png" alt="" width={64} height={64} priority />
          <span>Mastertrainer<br />Academy</span>
        </header>
        <div className="login-card-body">
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
        <p className="powered login-powered">Powered by <strong>Traqx</strong> software</p>
      </section>
    </div>
  );
}
