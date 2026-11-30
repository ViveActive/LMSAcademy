import Topbar from "../topbar";
import { requireUser } from "@/lib/user";

// Persoonlijke pagina: wordt per verzoek opgebouwd met de login-sessie.
export const instant = false;

export const metadata = { title: "Opleidingen · Mastertrainer Academy" };

export default async function CoursesPage() {
  const { email } = await requireUser();
  return (
    <>
      <Topbar email={email} />
      <main>
        <h1>Mijn opleidingen</h1>
        <p className="sub">Ingelogd als {email}</p>
        <div className="card">
          <p>Hier komen straks je opleidingen, met je voortgang per module.</p>
        </div>
      </main>
    </>
  );
}
