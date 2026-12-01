import Image from "next/image";
import { Suspense } from "react";
import LoginForm from "./login-form";

export const metadata = { title: "Inloggen · Mastertrainer Academy" };

// Inlogpagina: sfeerfoto met de belofte van de academy links, inlogkaart rechts.
// Zet een eigen foto in web/public/inloggen.jpg; zonder foto valt de pagina terug op een donkerblauwe achtergrond.
export default function LoginPage() {
  return (
    <div className="login-hero">
      <section className="login-intro">
        <h1>Mastertrainer Academy</h1>
        <p className="login-tagline">Knowledge - Skills - Results</p>
        <ul className="login-usps">
          <li>Elearning</li>
          <li>Certification</li>
          <li>Updates &amp; Webinars</li>
        </ul>
        <p className="login-pill">Be updated, prepared and certified.</p>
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
