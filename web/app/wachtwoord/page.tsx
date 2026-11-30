import Topbar from "../topbar";
import PasswordForm from "./password-form";
import { requireUser } from "@/lib/user";

// Persoonlijke pagina: wordt per verzoek opgebouwd met de login-sessie.
export const instant = false;

export const metadata = { title: "Wachtwoord · Mastertrainer Academy" };

export default async function PasswordPage() {
  const { email } = await requireUser();
  return (
    <>
      <Topbar email={email} />
      <main>
        <div className="card narrow">
          <h1>Wachtwoord instellen</h1>
          <p className="sub">Kies een wachtwoord van minimaal 8 tekens.</p>
          <PasswordForm />
        </div>
      </main>
    </>
  );
}
