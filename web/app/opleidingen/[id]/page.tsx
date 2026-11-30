import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../topbar";
import { requireUser } from "@/lib/user";
import { getCourse, isAdmin, myProgress } from "@/lib/academy";
import { KIND_LABEL, orderLessons, progressPct } from "@/lib/lesson-utils";

export const instant = false;


export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, email } = await requireUser();
  const data = await getCourse(supabase, decodeURIComponent(id));
  if (!data) notFound();

  const { course, modules, lessons } = data;
  const visible = lessons.filter((l) => l.published);
  // Beheerders zien ook concept-lessen in de lijst, zodat ze tijdens het bouwen kunnen kijken.
  const admin = await isAdmin(supabase);
  const listed = orderLessons(modules, admin ? lessons : visible);
  const progress = await myProgress(supabase, visible.map((l) => l.id));
  const done = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  const ordered = orderLessons(modules, visible);
  const pct = progressPct(visible, progress);
  const next = ordered.find((l) => !done.has(l.id));

  return (
    <>
      <Topbar email={email} />
      <main>
        <p className="crumb"><Link href="/opleidingen">Opleidingen</Link></p>
        <h1>{course.name}</h1>
        {course.description && <p className="sub">{course.description}</p>}

        <div className="card progress-card">
          <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Voortgang">
            <span style={{ width: `${pct}%` }} />
          </div>
          <p>{pct}% van de verplichte lessen afgerond</p>
          {next && <Link className="btn" href={`/les/${next.id}`}>{done.size === 0 ? "Begin" : "Ga verder"}: {next.title}</Link>}
        </div>

        {/* Met modules: per module een kopje. Alleen lessen: één doorlopende lijst. */}
        {(course.use_modules === false ? [{ id: "", name: "" }] : modules).map((m) => {
          const ls = m.id ? listed.filter((l) => l.module_id === m.id) : listed;
          if (ls.length === 0) return null;
          return (
            <section key={m.id || "lessen"} className="module">
              {m.name && <h2>{m.name}</h2>}
              <ol className="lessons">
                {ls.map((l) => (
                  <li key={l.id} className={done.has(l.id) ? "done" : ""}>
                    <span className="check" aria-label={done.has(l.id) ? "Afgerond" : "Nog niet afgerond"}>{done.has(l.id) ? "✓" : ""}</span>
                    <Link href={`/les/${l.id}`}>{l.title}</Link>
                    <span className="muted small">{KIND_LABEL[l.kind]}{l.required ? "" : " · optioneel"}</span>
                    {!l.published && <span className="badge">Concept</span>}
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </main>
    </>
  );
}
