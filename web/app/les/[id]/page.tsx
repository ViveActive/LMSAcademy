import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../topbar";
import { requireUser } from "@/lib/user";
import { getCourse, getLesson, myProgress } from "@/lib/academy";
import { bodyBlocks, fileKind, nextLesson, orderLessons, videoEmbedUrl } from "@/lib/lesson-utils";
import { completeLesson } from "./actions";

export const instant = false;

const BUNNY_LIBRARY_ID = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID ?? "";
const PDF_BUCKET = "lesstof";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, email } = await requireUser();

  const lesson = await getLesson(supabase, id);
  if (!lesson) notFound();
  const courseId = lesson.modules.course_id;

  // Openen vastleggen; een beheerder zonder lidmaatschap kan meekijken zonder voortgang.
  const { error: openErr } = await supabase.rpc("open_lesson", { p_lesson_id: id });
  const tracking = !openErr;

  const course = await getCourse(supabase, courseId);
  const ordered = course ? orderLessons(course.modules, course.lessons.filter((l) => l.published)) : [];
  const next = nextLesson(ordered, id);
  const progress = tracking ? await myProgress(supabase, [id]) : [];
  const isDone = progress.some((p) => p.completed_at);

  // Hoofdbestand van de les (pdf, afbeelding of audio): tijdelijke link uit de privé-bucket.
  let fileUrl: string | null = null;
  const fk = fileKind(lesson.file_path);
  if (fk && lesson.file_path) {
    const { data } = await supabase.storage.from(PDF_BUCKET).createSignedUrl(lesson.file_path, 60 * 60);
    fileUrl = data?.signedUrl ?? null;
  }
  // Afbeeldingen en audio in de tekst: tijdelijke links, net als de pdf.
  const blocks = bodyBlocks(lesson.body, lesson.id);
  const mediaPaths = blocks.flatMap((b) => (b.type === "p" ? [] : [b.path]));
  const mediaUrls = new Map<string, string>();
  if (mediaPaths.length) {
    const { data } = await supabase.storage.from(PDF_BUCKET).createSignedUrls(mediaPaths, 60 * 60);
    for (const r of data ?? []) if (r.path && r.signedUrl) mediaUrls.set(r.path, r.signedUrl);
  }
  // Kopfoto: de foto van de module (bij een opleiding met modules), anders de foto van de opleiding.
  const heroPath = (course?.course.use_modules !== false && lesson.modules.cover_path) || course?.course.cover_path || null;
  let heroUrl: string | null = null;
  if (heroPath) {
    const { data } = await supabase.storage.from(PDF_BUCKET).createSignedUrl(heroPath, 60 * 60);
    heroUrl = data?.signedUrl ?? null;
  }
  const embed = videoEmbedUrl(lesson.video_id, BUNNY_LIBRARY_ID);

  return (
    <>
      <Topbar email={email} />
      <main>
        <p className="crumb">
          <Link href="/opleidingen">Opleidingen</Link> ·{" "}
          {course && <Link href={`/opleidingen/${encodeURIComponent(courseId)}`}>{course.course.name}</Link>} ·{" "}
          {lesson.modules.name}
        </p>
        {heroUrl && (
          <div className="lesson-hero">
            {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
            <img src={heroUrl} alt="" />
          </div>
        )}
        <h1>{lesson.title}</h1>
        {!lesson.published && <p className="badge warn">Concept: alleen zichtbaar voor beheerders</p>}

        {embed && (
          <div className="video">
            <iframe src={embed} title={lesson.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" />
          </div>
        )}

        {fk === "afbeelding" && fileUrl && (
          <figure className="lesson-media">
            {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
            <img src={fileUrl} alt={lesson.title} />
          </figure>
        )}

        {fk === "audio" && fileUrl && (
          <div className="card lesson-media"><audio controls preload="metadata" src={fileUrl} /></div>
        )}

        {fk === "pdf" && fileUrl && (
          <p><a className="btn" href={fileUrl} target="_blank" rel="noopener noreferrer">Open de pdf</a></p>
        )}

        {!embed && !fileUrl && blocks.length === 0 && (
          <p className="card muted">Deze les heeft nog geen inhoud.</p>
        )}

        {blocks.length > 0 && (
          <div className="card body">
            {blocks.map((b, i) =>
              b.type === "audio" ? (
                mediaUrls.has(b.path) ? (
                  <figure key={i}>
                    <audio controls preload="metadata" src={mediaUrls.get(b.path)} />
                    {b.alt && <figcaption>{b.alt}</figcaption>}
                  </figure>
                ) : null
              ) : b.type === "img" ? (
                mediaUrls.has(b.path) ? (
                  <figure key={i}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- tijdelijke link uit Supabase Storage */}
                    <img src={mediaUrls.get(b.path)} alt={b.alt} loading="lazy" />
                    {b.alt && <figcaption>{b.alt}</figcaption>}
                  </figure>
                ) : null
              ) : (
                <p key={i}>
                  {b.lines.map((l, j) => (
                    <span key={j}>{j > 0 && <br />}{l}</span>
                  ))}
                </p>
              ),
            )}
          </div>
        )}

        <div className="lesson-actions">
          {tracking && !isDone && (
            <form action={completeLesson}>
              <input type="hidden" name="lesson_id" value={id} />
              <input type="hidden" name="next_id" value={next?.id ?? ""} />
              <input type="hidden" name="course_id" value={courseId} />
              <button type="submit">Afgerond{next ? ", naar de volgende les" : ""}</button>
            </form>
          )}
          {isDone && <p className="badge good">Afgerond</p>}
          {(isDone || !tracking) && next && <Link className="btn" href={`/les/${next.id}`}>Volgende les: {next.title}</Link>}
          {!tracking && <p className="note">Je bekijkt deze les als beheerder; je voortgang wordt niet bijgehouden.</p>}
        </div>
      </main>
    </>
  );
}
