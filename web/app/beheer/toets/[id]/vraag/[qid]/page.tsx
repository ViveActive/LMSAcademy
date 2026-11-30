import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../../../../topbar";
import CoverUpload from "../../../../opleiding/[id]/cover-upload";
import { adminExam, requireAdmin } from "@/lib/admin";
import { signedUrls } from "@/lib/academy";
import { isUuid, MAX_OPTIONS, QUESTION_KIND_LABEL } from "@/lib/exam-utils";
import { deleteQuestion, updateQuestion } from "../../../../toets-actions";

export const instant = false;

export default async function AdminQuestionPage({ params, searchParams }: {
  params: Promise<{ id: string; qid: string }>; searchParams: Promise<{ opgeslagen?: string }>;
}) {
  const { id, qid } = await params;
  const { opgeslagen } = await searchParams;
  if (!isUuid(id) || !isUuid(qid)) notFound();
  const { supabase, email } = await requireAdmin();
  const data = await adminExam(supabase, id);
  const q = data?.questions.find((x) => x.id === qid);
  if (!data || !q) notFound();
  const nr = data.questions.indexOf(q) + 1;
  const urls = await signedUrls(supabase, [q.image_path, ...q.options.map((o) => o.image_path)]);
  // Bestaande antwoorden plus lege regels om aan te vullen (tot het maximum)
  const rows = q.kind === "waar_onwaar" ? q.options : [...q.options, ...Array.from({ length: Math.max(0, Math.min(3, MAX_OPTIONS - q.options.length)) }, () => null)];
  const waar = q.options.find((o) => o.label === "Waar")?.correct ?? true;

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumb">
          <Link href="/beheer">Beheer</Link> · <Link href={`/beheer/toets/${id}`}>{data.exam.title}</Link> · Vraag {nr}
        </p>
        <h1>Vraag {nr}</h1>
        <p className="sub">{QUESTION_KIND_LABEL[q.kind]}{q.kind === "meerkeuze" ? " · vink één of meer juiste antwoorden aan" : ""}</p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}

        <form action={updateQuestion} className="card section">
          <input type="hidden" name="exam_id" value={id} />
          <input type="hidden" name="question_id" value={q.id} />
          <input type="hidden" name="rows" value={rows.length} />
          <label htmlFor="prompt">Vraag</label>
          <textarea id="prompt" name="prompt" defaultValue={q.prompt} rows={3} required maxLength={2000} />
          <label>Afbeelding bij de vraag (optioneel)</label>
          {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
          {q.image_path && urls.get(q.image_path) && <img src={urls.get(q.image_path)} alt="" className="cover-preview" />}
          <CoverUpload folder="toetsen" id={id} current={q.image_path} name="image_path" />

          <h2>Antwoorden</h2>
          {q.kind === "waar_onwaar" ? (
            <div className="checks">
              <input type="hidden" name="opt_id_0" value={q.options[0]?.id ?? ""} />
              <input type="hidden" name="opt_id_1" value={q.options[1]?.id ?? ""} />
              <label className="checkbox"><input type="radio" name="correct" value="waar" defaultChecked={waar} /> Het juiste antwoord is <b>Waar</b></label>
              <label className="checkbox"><input type="radio" name="correct" value="niet" defaultChecked={!waar} /> Het juiste antwoord is <b>Niet waar</b></label>
            </div>
          ) : (
            <div className="option-rows">
              {rows.map((o, i) => (
                <div key={o?.id ?? `nieuw-${i}`} className="option-row">
                  <input type="hidden" name={`opt_id_${i}`} value={o?.id ?? ""} />
                  <label className="checkbox correct-box" title="Juist antwoord">
                    <input type="checkbox" name={`opt_correct_${i}`} defaultChecked={o?.correct ?? false} /> Juist
                  </label>
                  <input name={`opt_label_${i}`} defaultValue={o?.label === "(afbeelding)" ? "" : o?.label ?? ""} placeholder={`Antwoord ${i + 1}`}
                    aria-label={`Antwoord ${i + 1}`} maxLength={500} />
                  <details className="module-photo">
                    <summary>{o?.image_path ? "Afbeelding bij dit antwoord wijzigen" : "Afbeelding bij dit antwoord"}</summary>
                    {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
                    {o?.image_path && urls.get(o.image_path) && <img src={urls.get(o.image_path)} alt="" className="cover-preview" />}
                    <CoverUpload folder="toetsen" id={id} current={o?.image_path ?? null} name={`opt_image_${i}`} />
                  </details>
                </div>
              ))}
              <p className="muted small">Laat een regel leeg om dat antwoord weg te halen. Wil je meer antwoorden, klik dan op &quot;Opslaan en verder&quot;: er komen lege regels bij (maximaal {MAX_OPTIONS}).</p>
            </div>
          )}
          <div className="lesson-actions">
            <button type="submit" name="next" value="terug">Opslaan</button>
            <button type="submit" name="next" value="verder" className="secondary">Opslaan en verder</button>
          </div>
        </form>

        <form action={deleteQuestion} className="danger-zone">
          <input type="hidden" name="exam_id" value={id} />
          <input type="hidden" name="question_id" value={q.id} />
          <button type="submit" className="link danger">Vraag verwijderen</button>
        </form>
      </main>
    </>
  );
}
