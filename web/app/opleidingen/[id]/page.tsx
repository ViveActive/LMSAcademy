import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../topbar";
import { requireUser } from "@/lib/user";
import { getCourse, isAdmin, myProgress } from "@/lib/academy";
import { fileKind, orderLessons, progressPct, type LessonKind } from "@/lib/lesson-utils";

export const instant = false;

const KIND_ICON: Record<LessonKind, string> = { video: "▶", tekst: "≡", afbeelding: "▣", audio: "♪", pdf: "⎙" };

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
  const withModules = course.use_modules !== false;

  // Tijdelijke links voor de foto's: opleiding, modules en de afbeelding van elke les (als miniatuur).
  const paths = [
    ...(course.cover_path ? [course.cover_path] : []),
    ...(withModules ? modules.flatMap((m) => (m.cover_path ? [m.cover_path] : [])) : []),
    ...listed.flatMap((l) => (l.file_path && fileKind(l.file_path) === "afbeelding" ? [l.file_path] : [])),
  ];
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("lesstof").createSignedUrls(paths, 60 * 60);
    for (const r of signed ?? []) if (r.path && r.signedUrl) urls.set(r.path, r.signedUrl);
  }
  const cover = course.cover_path ? urls.get(course.cover_path) : undefined;

  // Toets en certificaat van deze opleiding (deelnemers zien alleen een gepubliceerde toets)
  const { data: exam } = await supabase.from("exams").select("id, title, pass_pct, published").eq("course_id", course.id).maybeSingle();
  const { data: me } = await supabase.rpc("current_member_id");
  const [{ data: best }, { data: cert }] = exam && me
    ? await Promise.all([
        supabase.from("exam_attempts").select("score_pct, passed").eq("exam_id", exam.id).eq("member_id", me)
          .order("passed", { ascending: false }).order("score_pct", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("certificates").select("code").eq("member_id", me).eq("course_id", course.id).not("code", "is", null).limit(1).maybeSingle(),
      ])
    : [{ data: null }, { data: null }];

  return (
    <>
      <Topbar email={email} />
      <main>
        <p className="crumb"><Link href="/opleidingen">Opleidingen</Link></p>

        <header className={cover ? "course-hero" : "course-hero plain"}>
          {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
          {cover && <img src={cover} alt="" />}
          <div className="course-hero-text">
            <h1>{course.name}</h1>
            {course.description && <p>{course.description}</p>}
          </div>
        </header>

        <div className="card progress-card">
          <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Voortgang">
            <span style={{ width: `${pct}%` }} />
          </div>
          <p>{pct}% van de verplichte lessen afgerond · {visible.length} {visible.length === 1 ? "les" : "lessen"}</p>
          {next && <Link className="btn" href={`/les/${next.id}`}>{done.size === 0 ? "Begin" : "Ga verder"}: {next.title}</Link>}
        </div>

        {/* Met modules: per module een kopje (met foto). Alleen lessen: één doorlopende lijst. */}
        {(withModules ? modules : [{ id: "", name: "", cover_path: null }]).map((m) => {
          const ls = m.id ? listed.filter((l) => l.module_id === m.id) : listed;
          if (ls.length === 0) return null;
          const mUrl = m.cover_path ? urls.get(m.cover_path) : undefined;
          return (
            <section key={m.id || "lessen"} className="module">
              {m.name && (
                mUrl ? (
                  <div className="module-banner">
                    {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
                    <img src={mUrl} alt="" />
                    <h2>{m.name}</h2>
                  </div>
                ) : <h2>{m.name}</h2>
              )}
              <ol className="lessons rich">
                {ls.map((l, i) => {
                  const thumb = l.file_path ? urls.get(l.file_path) : undefined;
                  const isDone = done.has(l.id);
                  return (
                    <li key={l.id} className={isDone ? "done" : ""}>
                      <Link href={`/les/${l.id}`} className="lesson-row">
                        <span className="thumb">
                          {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
                          {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span aria-hidden="true">{KIND_ICON[l.kind]}</span>}
                        </span>
                        <span className="lesson-text">
                          <span className="lesson-title">{i + 1}. {l.title}</span>
                          {!l.required && <span className="muted small">Optioneel</span>}
                        </span>
                        {!l.published && <span className="badge">Concept</span>}
                        <span className="check" aria-label={isDone ? "Afgerond" : "Nog niet afgerond"}>{isDone ? "✓" : ""}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}

        {exam && (
          <section className="card exam-card">
            <div className="exam-icon" aria-hidden="true">✎</div>
            <div className="exam-text">
              <h2>{exam.title}{!exam.published && <span className="badge">Concept</span>}</h2>
              <p className="muted">
                {cert ? `Geslaagd${best ? ` met ${best.score_pct}%` : ""}. Je certificaat staat klaar.`
                  : best ? `Je beste score tot nu toe: ${best.score_pct}%. Je hebt ${exam.pass_pct}% nodig.`
                  : `Rond de opleiding af met de toets. Bij ${exam.pass_pct}% goed krijg je een certificaat.`}
              </p>
            </div>
            <div className="exam-actions">
              {cert?.code && <Link className="btn" href={`/certificaat/${cert.code}`}>Bekijk certificaat</Link>}
              {!cert && <Link className="btn" href={`/toets/${exam.id}`}>{best ? "Opnieuw proberen" : "Start de toets"}</Link>}
            </div>
          </section>
        )}
      </main>
    </>
  );
}
