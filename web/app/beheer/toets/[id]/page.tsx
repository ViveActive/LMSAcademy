import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../../topbar";
import MoveButtons from "../../move-buttons";
import { adminExam, requireAdmin } from "@/lib/admin";
import { isUuid, QUESTION_KIND_LABEL, formatDateNl } from "@/lib/exam-utils";
import { createQuestion, deleteExam, moveQuestion, updateExam } from "../../toets-actions";

export const instant = false;

export default async function AdminExamPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ opgeslagen?: string }>;
}) {
  const { id } = await params;
  const { opgeslagen } = await searchParams;
  if (!isUuid(id)) notFound();
  const { supabase, email } = await requireAdmin();
  const data = await adminExam(supabase, id);
  if (!data) notFound();
  const { exam, course, questions, attempts } = data;
  const courseUrl = `/beheer/opleiding/${encodeURIComponent(exam.course_id)}`;
  const noAnswer = questions.filter((q) => !q.options.some((o) => o.correct)).length;

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumb"><Link href="/beheer">Beheer</Link> · <Link href={courseUrl}>{course?.name ?? "Opleiding"}</Link></p>
        <h1>{exam.title}</h1>
        <p className="sub">
          {exam.published ? "Gepubliceerd" : "Concept"} · {questions.length} {questions.length === 1 ? "vraag" : "vragen"} · geslaagd vanaf {exam.pass_pct}% ·{" "}
          <Link href={`/toets/${exam.id}`}>Bekijk als deelnemer</Link>
        </p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}
        {noAnswer > 0 && <p className="msg error">{noAnswer === 1 ? "1 vraag heeft" : `${noAnswer} vragen hebben`} nog geen juist antwoord. Die vraag telt dan altijd als fout.</p>}

        <form action={updateExam} className="card section">
          <h2>Instellingen</h2>
          <input type="hidden" name="exam_id" value={exam.id} />
          <label htmlFor="title">Naam van de toets</label>
          <input id="title" name="title" defaultValue={exam.title} required maxLength={200} />
          <label htmlFor="intro">Uitleg vooraf (optioneel)</label>
          <textarea id="intro" name="intro" defaultValue={exam.intro ?? ""} rows={3} maxLength={4000} />
          <label htmlFor="pass_pct">Geslaagd vanaf (percentage goed)</label>
          <input id="pass_pct" name="pass_pct" type="number" min={0} max={100} defaultValue={exam.pass_pct} className="narrow" />
          <label className="checkbox"><input type="checkbox" name="published" defaultChecked={exam.published} /> Gepubliceerd (deelnemers kunnen de toets maken)</label>
          <p className="muted small">Wie slaagt, krijgt automatisch een certificaat van deze opleiding.</p>
          <button type="submit">Opslaan</button>
        </form>

        <h2 className="section-title">Vragen</h2>
        <section className="card section admin-module">
          {questions.length === 0 && <p className="muted">Nog geen vragen. Voeg hieronder de eerste toe.</p>}
          {questions.length > 0 && (
            <ol className="lessons">
              {questions.map((q, i) => (
                <li key={q.id}>
                  <Link href={`/beheer/toets/${exam.id}/vraag/${q.id}`}>{i + 1}. {q.prompt}</Link>
                  <span className="badge">{QUESTION_KIND_LABEL[q.kind]}</span>
                  {q.image_path && <span className="badge">Afbeelding</span>}
                  {!q.options.some((o) => o.correct) && <span className="badge warn">Geen juist antwoord</span>}
                  <MoveButtons action={moveQuestion} courseId={exam.id} field="question_id" id={q.id} first={i === 0} last={i === questions.length - 1} />
                </li>
              ))}
            </ol>
          )}
          <form action={createQuestion} className="inline-form">
            <input type="hidden" name="exam_id" value={exam.id} />
            <input name="prompt" placeholder="Typ een nieuwe vraag" aria-label="Nieuwe vraag" required maxLength={2000} />
            <select name="kind" aria-label="Soort vraag" defaultValue="meerkeuze">
              <option value="meerkeuze">Meerkeuze</option>
              <option value="waar_onwaar">Waar of niet waar</option>
            </select>
            <button type="submit" className="secondary">Vraag toevoegen</button>
          </form>
        </section>

        <h2 className="section-title">Resultaten</h2>
        <section className="card section">
          {attempts.length === 0 ? <p className="muted">Nog niemand heeft de toets gemaakt.</p> : (
            <table className="results">
              <thead><tr><th>Deelnemer</th><th>Datum</th><th>Score</th><th>Uitslag</th></tr></thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td>{[a.members?.first_name, a.members?.last_name].filter(Boolean).join(" ") || a.members?.email || "Onbekend"}</td>
                    <td>{formatDateNl(a.submitted_at)}</td>
                    <td>{a.score_pct}%</td>
                    <td>{a.passed ? <span className="badge good">Geslaagd</span> : <span className="badge">Niet geslaagd</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <form action={deleteExam} className="danger-zone">
          <input type="hidden" name="exam_id" value={exam.id} />
          <input type="hidden" name="course_id" value={exam.course_id} />
          <button type="submit" className="link danger">Toets verwijderen (met alle vragen en resultaten)</button>
        </form>
      </main>
    </>
  );
}
