import Link from "next/link";
import Topbar from "../topbar";
import { requireUser } from "@/lib/user";
import { coverUrls, isAdmin, listCourses, myCourseProgress } from "@/lib/academy";

// Persoonlijke pagina: wordt per verzoek opgebouwd met de login-sessie.
export const instant = false;

export const metadata = { title: "Opleidingen · Mastertrainer Academy" };

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ weergave?: string }> }) {
  const { weergave } = await searchParams;
  const tiles = weergave !== "lijst"; // tegels zijn de standaard
  const { supabase, email } = await requireUser();
  const [courses, progress, admin] = await Promise.all([
    listCourses(supabase),
    myCourseProgress(supabase),
    isAdmin(supabase),
  ]);
  const covers = tiles ? await coverUrls(supabase, courses) : new Map<string, string>();

  return (
    <>
      <Topbar email={email} admin={admin} />
      <main className={tiles ? "wide" : undefined}>
        <div className="heading-row">
          <div>
            <h1>Mijn opleidingen</h1>
            <p className="sub">Ingelogd als {email}</p>
          </div>
          {courses.length > 0 && (
            <nav className="view-toggle" aria-label="Weergave">
              <Link href="/opleidingen?weergave=tegels" aria-current={tiles ? "page" : undefined}>Tegels</Link>
              <Link href="/opleidingen?weergave=lijst" aria-current={!tiles ? "page" : undefined}>Lijst</Link>
            </nav>
          )}
        </div>
        {courses.length === 0 ? (
          <div className="card">
            <p>Er staan nog geen opleidingen voor je klaar. Zodra je groep toegang krijgt, zie je ze hier.</p>
          </div>
        ) : (
          <ul className={tiles ? "tiles" : "list"}>
            {courses.map((c) => {
              const p = progress.get(c.id);
              const status = p?.completed_at ? "Afgerond" : p?.started_at ? "Bezig" : "Nog niet gestart";
              const href = `/opleidingen/${encodeURIComponent(c.id)}`;
              const badges = (
                <div className="badges">
                  {admin && !c.published && <span className="badge warn">Concept</span>}
                  <span className={p?.completed_at ? "badge good" : "badge"}>{status}</span>
                </div>
              );
              if (tiles) {
                const cover = c.cover_path ? covers.get(c.cover_path) : undefined;
                return (
                  <li key={c.id} className="tile">
                    <Link href={href} className="tile-link">
                      <div className="tile-cover">
                        {cover ? (
                          // eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage
                          <img src={cover} alt="" loading="lazy" />
                        ) : (
                          <span aria-hidden="true">{c.name.slice(0, 1).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="tile-body">
                        <span className="title">{c.name}</span>
                        {c.description && <p className="muted small">{c.description}</p>}
                        {badges}
                      </div>
                    </Link>
                  </li>
                );
              }
              return (
                <li key={c.id} className="card row">
                  <div>
                    <Link href={href} className="title">{c.name}</Link>
                    {c.description && <p className="muted">{c.description}</p>}
                  </div>
                  {badges}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
