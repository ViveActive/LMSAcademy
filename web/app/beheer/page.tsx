import Link from "next/link";
import Topbar from "../topbar";
import { adminCourses, requireAdmin } from "@/lib/admin";
import { createCourse, moveCourse } from "./actions";
import MoveButtons from "./move-buttons";

export const instant = false;
export const metadata = { title: "Beheer · Mastertrainer Academy" };

export default async function AdminPage() {
  const { supabase, email } = await requireAdmin();
  const courses = await adminCourses(supabase);

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <div className="heading-row">
          <h1>Beheer</h1>
          <div className="badges">
            <Link href="/beheer/inlogpagina" className="btn secondary">Inlogpagina</Link>
            <Link href="/beheer/toegang" className="btn secondary">Toegangsniveaus</Link>
            <Link href="/beheer/kanalen" className="btn">Community-kanalen</Link>
          </div>
        </div>
        <p className="sub">Maak opleidingen aan, zet ze met de pijltjes in de juiste volgorde, vul ze met modules en lessen en bepaal welke groepen ze zien.</p>

        {courses.length > 0 && (
          <ul className="list">
            {courses.map((c, i) => (
              <li key={c.id} className="card row">
                <div>
                  <Link href={`/beheer/opleiding/${encodeURIComponent(c.id)}`} className="title">{c.name}</Link>
                  {c.description && <p className="muted">{c.description}</p>}
                </div>
                <div className="badges">
                  <MoveButtons action={moveCourse} courseId={c.id} field="_" id={c.id} first={i === 0} last={i === courses.length - 1} />
                  {c.hidden && <span className="badge">Verborgen</span>}
                  <span className={c.published ? "badge good" : "badge warn"}>{c.published ? "Gepubliceerd" : "Concept"}</span>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form action={createCourse} className="card section">
          <h2>Nieuwe opleiding</h2>
          <label htmlFor="name">Naam</label>
          <input id="name" name="name" required maxLength={200} placeholder="Bijvoorbeeld: Mastertrainer basis" />
          <button type="submit">Opleiding aanmaken</button>
          <p className="note">Een nieuwe opleiding is eerst een concept. Leden zien hem pas als je hem publiceert en een groep toegang geeft.</p>
        </form>
      </main>
    </>
  );
}
