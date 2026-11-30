// Knoppen omhoog/omlaag voor een item in een lijst; de actie bepaalt wat er verschuift.
export default function MoveButtons({
  action, courseId, field, id, first, last,
}: {
  action: (fd: FormData) => Promise<void>;
  courseId: string; field: string; id: string; first: boolean; last: boolean;
}) {
  return (
    <form action={action} className="move">
      <input type="hidden" name="course_id" value={courseId} />
      <input type="hidden" name={field} value={id} />
      <button type="submit" name="dir" value="op" className="icon" disabled={first} aria-label="Omhoog">↑</button>
      <button type="submit" name="dir" value="neer" className="icon" disabled={last} aria-label="Omlaag">↓</button>
    </form>
  );
}
