import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../../topbar";
import MoveButtons from "../../move-buttons";
import CoverUpload from "./cover-upload";
import { createExam } from "../../toets-actions";
import { adminCourse, adminExamForCourse, requireAdmin } from "@/lib/admin";
import { KIND_LABEL, orderLessons, type LessonRow } from "@/lib/lesson-utils";
import {
  createLesson, createModule, deleteModule, moveLesson, moveModule, setCourseAccess, updateCourse, updateModule,
} from "../../actions";

export const instant = false;


export default async function AdminCoursePage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ opgeslagen?: string }> }) {
  const { id } = await params;
  const { opgeslagen } = await searchParams;
  const { supabase, email } = await requireAdmin();
  const data = await adminCourse(supabase, decodeURIComponent(id));
  if (!data) notFound();
  const { course, modules, lessons, groups, access } = data;
  const exam = await adminExamForCourse(supabase, course.id);

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumb"><Link href="/beheer">Beheer</Link></p>
        <h1>{course.name}</h1>
        <p className="sub">
          {course.published ? "Gepubliceerd" : "Concept"} · {access.size} {access.size === 1 ? "groep" : "groepen"} met toegang ·{" "}
          <Link href={`/opleidingen/${encodeURIComponent(course.id)}`}>Bekijk als deelnemer</Link>
        </p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}

        <form action={updateCourse} className="card section">
          <h2>Gegevens</h2>
          <input type="hidden" name="course_id" value={course.id} />
          <label htmlFor="name">Naam</label>
          <input id="name" name="name" defaultValue={course.name} required maxLength={200} />
          <label htmlFor="description">Korte omschrijving</label>
          <textarea id="description" name="description" defaultValue={course.description ?? ""} rows={3} maxLength={2000} />
          <label>Omslagfoto (voor de tegelweergave)</label>
          <CoverUpload folder="opleidingen" id={course.id} current={course.cover_path} />
          <fieldset className="opbouw">
            <legend>Opbouw</legend>
            <label className="checkbox"><input type="radio" name="opbouw" value="modules" defaultChecked={course.use_modules} /> Met modules (opleiding, modules, lessen)</label>
            <label className="checkbox"><input type="radio" name="opbouw" value="lessen" defaultChecked={!course.use_modules} /> Alleen lessen (opleiding, lessen)</label>
          </fieldset>
          <label className="checkbox"><input type="checkbox" name="published" defaultChecked={course.published} /> Gepubliceerd (zichtbaar voor groepen met toegang)</label>
          <label className="checkbox"><input type="checkbox" name="hidden" defaultChecked={course.hidden} /> Verbergen (ook voor beheerders uit de lijst)</label>
          <button type="submit">Opslaan</button>
        </form>

        <form action={setCourseAccess} className="card section" id="toegang">
          <h2>Toegang</h2>
          <input type="hidden" name="course_id" value={course.id} />
          {groups.length === 0 ? (
            <p className="muted">Er zijn nog geen groepen.</p>
          ) : (
            <div className="checks">
              {groups.map((g) => (
                <label key={g.id} className="checkbox">
                  <input type="checkbox" name="group_id" value={g.id} defaultChecked={access.has(g.id)} /> {g.name}
                </label>
              ))}
            </div>
          )}
          <button type="submit">Toegang opslaan</button>
        </form>

        {course.use_modules ? (
          <>
            <h2 className="section-title">Modules en lessen</h2>
            {modules.length === 0 && <p className="muted">Nog geen modules. Begin hieronder met de eerste.</p>}
            {modules.map((m, mi) => {
              const own = lessons.filter((l) => l.module_id === m.id);
              return (
                <section key={m.id} className="card section admin-module">
                  <form action={updateModule} className="inline-form">
                    <input type="hidden" name="course_id" value={course.id} />
                    <input type="hidden" name="module_id" value={m.id} />
                    <input name="name" defaultValue={m.name} aria-label="Naam van de module" required maxLength={200} />
                    <label className="checkbox"><input type="checkbox" name="required" defaultChecked={m.required} /> Verplicht</label>
                    <button type="submit" className="secondary">Opslaan</button>
                    <details className="module-photo">
                      <summary>{m.cover_path ? "Foto van deze module wijzigen" : "Foto voor deze module (anders de foto van de opleiding)"}</summary>
                      <CoverUpload folder="modules" id={m.id} current={m.cover_path} />
                    </details>
                  </form>
                  <div className="tools">
                    <MoveButtons action={moveModule} courseId={course.id} field="module_id" id={m.id} first={mi === 0} last={mi === modules.length - 1} />
                    {own.length === 0 && (
                      <form action={deleteModule}>
                        <input type="hidden" name="course_id" value={course.id} />
                        <input type="hidden" name="module_id" value={m.id} />
                        <button type="submit" className="link danger">Module verwijderen</button>
                      </form>
                    )}
                  </div>
                  <LessonList courseId={course.id} lessons={own} />
                  <NewLesson courseId={course.id} moduleId={m.id} />
                </section>
              );
            })}

            <form action={createModule} className="card section">
              <input type="hidden" name="course_id" value={course.id} />
              <label htmlFor="module-name">Nieuwe module</label>
              <input id="module-name" name="name" placeholder="Bijvoorbeeld: Didactiek" required maxLength={200} />
              <button type="submit">Module toevoegen</button>
            </form>
          </>
        ) : (
          <>
            <h2 className="section-title">Lessen</h2>
            <section className="card section admin-module">
              {lessons.length === 0 && <p className="muted">Nog geen lessen. Geef hieronder de eerste les een naam.</p>}
              <LessonList courseId={course.id} lessons={orderLessons(modules, lessons)} />
              <NewLesson courseId={course.id} moduleId={modules[0]?.id ?? ""} />
            </section>
          </>
        )}

        <h2 className="section-title">Toets en certificaat</h2>
        <section className="card section">
          {exam ? (
            <p>
              <Link href={`/beheer/toets/${exam.id}`}>{exam.title}</Link>{" "}
              <span className="badge">{exam.published ? "Gepubliceerd" : "Concept"}</span>{" "}
              <span className="muted small">geslaagd vanaf {exam.pass_pct}%, daarna automatisch een certificaat</span>
            </p>
          ) : (
            <form action={createExam}>
              <input type="hidden" name="course_id" value={course.id} />
              <p className="muted">Nog geen toets. Met een toets kunnen deelnemers een certificaat halen.</p>
              <button type="submit">Toets toevoegen</button>
            </form>
          )}
        </section>
      </main>
    </>
  );
}

function LessonList({ courseId, lessons }: { courseId: string; lessons: LessonRow[] }) {
  if (lessons.length === 0) return null;
  return (
    <ul className="lessons">
      {lessons.map((l, li) => (
        <li key={l.id}>
          <Link href={`/beheer/les/${l.id}`}>{l.title}</Link>
          <span className="badge">{KIND_LABEL[l.kind]}</span>
          {!l.published && <span className="badge warn">Concept</span>}
          <MoveButtons action={moveLesson} courseId={courseId} field="lesson_id" id={l.id} first={li === 0} last={li === lessons.length - 1} />
        </li>
      ))}
    </ul>
  );
}

function NewLesson({ courseId, moduleId }: { courseId: string; moduleId: string }) {
  return (
    <form action={createLesson} className="inline-form">
      <input type="hidden" name="course_id" value={courseId} />
      <input type="hidden" name="module_id" value={moduleId} />
      <input name="title" placeholder="Naam van een nieuwe les" aria-label="Naam van een nieuwe les" required maxLength={200} />
      <button type="submit" className="secondary">Les toevoegen</button>
    </form>
  );
}
