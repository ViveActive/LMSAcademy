import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../../topbar";
import { adminLesson, requireAdmin } from "@/lib/admin";
import { deleteLesson, updateLesson } from "../../actions";
import FileUpload from "./file-upload";
import { KIND_LABEL, LESSON_KINDS } from "@/lib/lesson-utils";
import MediaUpload from "./media-upload";

export const instant = false;

const UUID = /^[0-9a-f-]{36}$/i;

export default async function AdminLessonPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ opgeslagen?: string }> }) {
  const { id } = await params;
  const { opgeslagen } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, email } = await requireAdmin();
  const lesson = await adminLesson(supabase, id);
  if (!lesson) notFound();
  const courseId = lesson.modules.course_id;
  const courseUrl = `/beheer/opleiding/${encodeURIComponent(courseId)}`;

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumb">
          <Link href="/beheer">Beheer</Link> / <Link href={courseUrl}>Opleiding</Link> / {lesson.modules.name}
        </p>
        <h1>{lesson.title}</h1>
        <p className="sub">
          {lesson.published ? "Gepubliceerd" : "Concept"} · <Link href={`/les/${lesson.id}`}>Bekijk als deelnemer</Link>
        </p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}

        <form action={updateLesson} className="card section">
          <input type="hidden" name="lesson_id" value={lesson.id} />
          <label htmlFor="title">Titel</label>
          <input id="title" name="title" defaultValue={lesson.title} required maxLength={200} />

          <label htmlFor="kind">Soort les</label>
          <select id="kind" name="kind" defaultValue={lesson.kind}>
            {LESSON_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>

          <label htmlFor="video_id">Video</label>
          <input id="video_id" name="video_id" defaultValue={lesson.video_id ?? ""} maxLength={300}
            placeholder="Bunny-video-id, of een link naar YouTube of Vimeo" />
          <p className="note">Alleen nodig bij een videoles.</p>

          <label htmlFor="bestand">Bestand</label>
          <FileUpload lessonId={lesson.id} current={lesson.file_path} />
          <p className="note">Bij een les van de soort Afbeelding, Audio of Pdf. Wil je meer afbeeldingen of audio tussen de tekst? Gebruik dan de knop onder de tekst.</p>

          <label htmlFor="body">Tekst</label>
          <textarea id="body" name="body" defaultValue={lesson.body ?? ""} rows={12}
            placeholder="De lestekst, of een toelichting bij de video, afbeelding, audio of pdf. Een lege regel begint een nieuwe alinea." />
          <MediaUpload lessonId={lesson.id} textareaId="body" />

          <label className="checkbox"><input type="checkbox" name="required" defaultChecked={lesson.required} /> Verplicht om de module af te ronden</label>
          <label className="checkbox"><input type="checkbox" name="published" defaultChecked={lesson.published} /> Gepubliceerd</label>
          <button type="submit">Opslaan</button>
        </form>

        <form action={deleteLesson} className="card section">
          <h2>Les verwijderen</h2>
          <input type="hidden" name="lesson_id" value={lesson.id} />
          <input type="hidden" name="course_id" value={courseId} />
          <p className="muted">Hiermee verdwijnen ook de voortgang van deelnemers op deze les en het pdf-bestand.</p>
          <label className="checkbox"><input type="checkbox" name="bevestig" required /> Ja, verwijder deze les</label>
          <button type="submit" className="danger">Verwijderen</button>
        </form>
      </main>
    </>
  );
}
