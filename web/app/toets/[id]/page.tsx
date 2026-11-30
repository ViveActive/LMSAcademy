import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../topbar";
import { requireUser } from "@/lib/user";
import { isAdmin, signedUrls } from "@/lib/academy";
import { isUuid } from "@/lib/exam-utils";
import { submitExam } from "./actions";

export const instant = false;

type LearnerExam = {
  id: string; course_id: string; title: string; intro: string | null; pass_pct: number;
  questions: { id: string; kind: string; prompt: string; image_path: string | null; multiple: boolean;
    options: { id: string; label: string; image_path: string | null }[] }[];
};

export default async function ExamPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ poging?: string }>;
}) {
  const { id } = await params;
  const { poging } = await searchParams;
  if (!isUuid(id)) notFound();
  const { supabase, email } = await requireUser();
  const { data, error } = await supabase.rpc("exam_for_learner", { p_exam_id: id });
  if (error || !data) notFound();
  const exam = data as LearnerExam;
  const [{ data: course }, admin] = await Promise.all([
    supabase.from("courses").select("name").eq("id", exam.course_id).maybeSingle(),
    isAdmin(supabase),
  ]);
  const courseUrl = `/opleidingen/${encodeURIComponent(exam.course_id)}`;

  // Uitslag van een poging (alleen de eigen pogingen zijn leesbaar)
  let result: { score_pct: number; passed: boolean; results: Record<string, boolean>; answers: Record<string, string[]> } | null = null;
  let certCode: string | null = null;
  if (poging && isUuid(poging)) {
    const { data: att } = await supabase.from("exam_attempts").select("score_pct, passed, results, answers").eq("id", poging).eq("exam_id", id).maybeSingle();
    result = att;
    if (att?.passed) {
      const { data: me } = await supabase.rpc("current_member_id");
      const { data: cert } = await supabase.from("certificates").select("code").eq("member_id", me).eq("course_id", exam.course_id)
        .not("code", "is", null).order("issued_at", { ascending: false }).limit(1).maybeSingle();
      certCode = cert?.code ?? null;
    }
  }

  const urls = await signedUrls(supabase, exam.questions.flatMap((q) => [q.image_path, ...q.options.map((o) => o.image_path)]));

  return (
    <>
      <Topbar email={email} admin={admin} />
      <main>
        <p className="crumb"><Link href="/opleidingen">Opleidingen</Link> · <Link href={courseUrl}>{course?.name ?? "Opleiding"}</Link></p>
        <h1>{exam.title}</h1>

        {result ? (
          <div className={`card result-card ${result.passed ? "passed" : "failed"}`}>
            <p className="result-score">{result.score_pct}%</p>
            <div>
              <h2>{result.passed ? "Gefeliciteerd, je bent geslaagd!" : "Helaas, nog niet geslaagd"}</h2>
              <p>{result.passed
                ? "Je certificaat staat voor je klaar."
                : `Je hebt ${exam.pass_pct}% nodig. Bekijk hieronder welke vragen fout gingen en probeer het opnieuw.`}</p>
              <div className="lesson-actions">
                {certCode && <Link className="btn" href={`/certificaat/${certCode}`}>Bekijk je certificaat</Link>}
                {!result.passed && <Link className="btn" href={`/toets/${id}`}>Opnieuw proberen</Link>}
                <Link href={courseUrl}>Terug naar de opleiding</Link>
              </div>
            </div>
          </div>
        ) : (
          <p className="sub">
            {exam.intro ? `${exam.intro} ` : ""}{exam.questions.length} {exam.questions.length === 1 ? "vraag" : "vragen"} · geslaagd vanaf {exam.pass_pct}%
          </p>
        )}

        {exam.questions.length === 0 ? <p className="muted">Deze toets heeft nog geen vragen.</p> : (
          <form action={submitExam}>
            <input type="hidden" name="exam_id" value={exam.id} />
            <input type="hidden" name="question_ids" value={exam.questions.map((q) => q.id).join(",")} />
            {exam.questions.map((q, i) => {
              const verdict = result ? result.results[q.id] : undefined;
              const chosen = new Set(result?.answers[q.id] ?? []);
              const img = q.image_path ? urls.get(q.image_path) : undefined;
              const hasOptionImages = q.options.some((o) => o.image_path);
              return (
                <fieldset key={q.id} className={`card question${verdict === true ? " goed" : verdict === false ? " fout" : ""}`} disabled={!!result}>
                  <legend className="sr-only">Vraag {i + 1}</legend>
                  <p className="question-nr">
                    Vraag {i + 1} van {exam.questions.length}
                    {verdict !== undefined && <span className={`badge ${verdict ? "good" : "warn"}`}>{verdict ? "Goed" : "Fout"}</span>}
                  </p>
                  <p className="question-prompt">{q.prompt}</p>
                  {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
                  {img && <img src={img} alt="" className="question-img" />}
                  {q.multiple && <p className="muted small">Er zijn meerdere juiste antwoorden.</p>}
                  <div className={hasOptionImages ? "answers grid" : "answers"}>
                    {q.options.map((o) => {
                      const oImg = o.image_path ? urls.get(o.image_path) : undefined;
                      return (
                        <label key={o.id} className="answer">
                          <input type={q.multiple ? "checkbox" : "radio"} name={`q_${q.id}`} value={o.id} defaultChecked={chosen.has(o.id)} />
                          {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
                          {oImg && <img src={oImg} alt="" />}
                          {o.label !== "(afbeelding)" && <span>{o.label}</span>}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
            {!result && <button type="submit" className="btn-large">Toets inleveren</button>}
          </form>
        )}
      </main>
    </>
  );
}
