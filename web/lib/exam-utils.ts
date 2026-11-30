// Pure hulpfuncties voor toetsen (getest in test/exam-utils.test.ts).

export type QuestionKind = "meerkeuze" | "waar_onwaar";
export const QUESTION_KIND_LABEL: Record<QuestionKind, string> = { meerkeuze: "Meerkeuze", waar_onwaar: "Waar of niet waar" };
export const MAX_OPTIONS = 8;

export type OptionInput = { id: string | null; label: string; correct: boolean; image_path: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

type FormLike = { get(name: string): unknown; getAll(name: string): unknown[] };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// Antwoordopties uit het beheerformulier: rijen opt_label_<i>, opt_id_<i>, opt_correct_<i>, opt_image_<i>.
// Lege rijen vallen weg. Bij waar/niet waar komt het juiste antwoord uit het keuzerondje "correct".
export function optionsFromForm(fd: FormLike, kind: QuestionKind, rows: number): OptionInput[] {
  if (kind === "waar_onwaar") {
    const waar = str(fd.get("correct")) !== "niet";
    return [
      { id: idOrNull(str(fd.get("opt_id_0"))), label: "Waar", correct: waar, image_path: null },
      { id: idOrNull(str(fd.get("opt_id_1"))), label: "Niet waar", correct: !waar, image_path: null },
    ];
  }
  const out: OptionInput[] = [];
  for (let i = 0; i < Math.min(rows, MAX_OPTIONS + 4); i++) {
    const label = str(fd.get(`opt_label_${i}`)).slice(0, 500);
    const image = str(fd.get(`opt_image_${i}`)).slice(0, 300) || null;
    if (!label && !image) continue;
    out.push({
      id: idOrNull(str(fd.get(`opt_id_${i}`))),
      label: label || "(afbeelding)",
      correct: fd.get(`opt_correct_${i}`) === "on",
      image_path: image,
    });
  }
  return out.slice(0, MAX_OPTIONS);
}

function idOrNull(v: string) {
  return isUuid(v) ? v : null;
}

// Antwoorden van de deelnemer: velden q_<vraag-id> met één of meer optie-id's.
export function answersFromForm(fd: FormLike, questionIds: string[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const q of questionIds) {
    if (!isUuid(q)) continue;
    out[q] = fd.getAll(`q_${q}`).map(str).filter(isUuid);
  }
  return out;
}

// Paden van afbeeldingen moeten in de map van de eigen toets staan.
export function inExamFolder(path: string | null, examId: string): boolean {
  return path === null || (path.startsWith(`toetsen/${examId}/`) && !path.includes(".."));
}

export function formatDateNl(iso: string): string {
  return new Date(iso).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" });
}
