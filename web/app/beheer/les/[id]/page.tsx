import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../../topbar";
import { adminLesson, requireAdmin } from "@/lib/admin";
import { deleteLesson, updateLesson } from "../../actions";
import FileUpload from "./file-upload";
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

          <p className="note">Vul in wat de les nodig heeft: een video, een bestand, tekst, of een combinatie. Alles wat je invult, ziet de deelnemer onder elkaar.</p>

          <label htmlFor="video_id">Video (optioneel)</label>
          <input id="video_id" name="video_id" defaultValue={lesson.video_id ?? ""} maxLength={300}
            placeholder="Bunny-video-id, of een link naar YouTube of Vimeo" />

          <label htmlFor="bestand">Bestand (optioneel): pdf, afbeelding of audio</label>
          <FileUpload lessonId={lesson.id} current={lesson.file_path} />

          <label htmlFor="body">Tekst (optioneel)</label>
          <textarea id="body" name="body" defaultValue={lesson.body ?? ""} rows={12}
            placeholder="De lestekst. Meer afbeeldingen of audio tussen de tekst? Gebruik de knop hieronder. Een lege regel begint een nieuwe alinea." />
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
