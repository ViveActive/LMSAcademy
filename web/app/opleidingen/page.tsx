import Link from "next/link";
import Topbar from "../topbar";
import { requireUser } from "@/lib/user";
import { isAdmin, listCourses, myCourseProgress } from "@/lib/academy";

// Persoonlijke pagina: wordt per verzoek opgebouwd met de login-sessie.
export const instant = false;

export const metadata = { title: "Opleidingen · Mastertrainer Academy" };

export default async function CoursesPage() {
  const { supabase, email } = await requireUser();
  const [courses, progress, admin] = await Promise.all([
    listCourses(supabase),
    myCourseProgress(supabase),
    isAdmin(supabase),
  ]);

  return (
    <>
      <Topbar email={email} admin={admin} />
      <main>
        <h1>Mijn opleidingen</h1>
        <p className="sub">Ingelogd als {email}</p>
        {courses.length === 0 ? (
          <div className="card">
            <p>Er staan nog geen opleidingen voor je klaar. Zodra je groep toegang krijgt, zie je ze hier.</p>
          </div>
        ) : (
          <ul className="list">
            {courses.map((c) => {
              const p = progress.get(c.id);
              const status = p?.completed_at ? "Afgerond" : p?.started_at ? "Bezig" : "Nog niet gestart";
              return (
                <li key={c.id} className="card row">
                  <div>
                    <Link href={`/opleidingen/${encodeURIComponent(c.id)}`} className="title">{c.name}</Link>
                    {c.description && <p className="muted">{c.description}</p>}
                  </div>
                  <div className="badges">
                    {admin && !c.published && <span className="badge warn">Concept</span>}
                    <span className={p?.completed_at ? "badge good" : "badge"}>{status}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
