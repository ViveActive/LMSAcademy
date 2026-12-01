// Pure hulpfuncties voor lessen: geen database, makkelijk te testen.

export type LessonKind = "video" | "tekst" | "afbeelding" | "audio" | "pdf";

// Soort van een les volgt uit de inhoud: video als er een video is, anders het bestand, anders tekst.
export function fileKind(path: string | null): "pdf" | "afbeelding" | "audio" | null {
  const p = (path ?? "").toLowerCase();
  if (/\.pdf$/.test(p)) return "pdf";
  if (/\.(jpg|jpeg|png|webp|gif)$/.test(p)) return "afbeelding";
  if (/\.(mp3|m4a|wav|ogg)$/.test(p)) return "audio";
  return null;
}

export function lessonKindFor(videoId: string | null, filePath: string | null): LessonKind {
  if ((videoId ?? "").trim()) return "video";
  return fileKind(filePath) ?? "tekst";
}

// Volgorde en namen zoals ze in de keuzelijsten en badges staan.
export const LESSON_KINDS: LessonKind[] = ["video", "tekst", "afbeelding", "audio", "pdf"];
export const KIND_LABEL: Record<LessonKind, string> = {
  video: "Video", tekst: "Tekst", afbeelding: "Afbeelding", audio: "Audio", pdf: "Pdf",
};

export type LessonRow = {
  id: string;
  module_id: string;
  title: string;
  position: number;
  kind: LessonKind;
  required: boolean;
  published: boolean;
  file_path?: string | null;
};

export type ModuleRow = { id: string; name: string; position: number | null; required: boolean; cover_path?: string | null };

export type ProgressRow = { lesson_id: string; completed_at: string | null };

// Spelerinstellingen: zo min mogelijk verwijzingen naar YouTube of Vimeo zelf.
const YT = "rel=0&modestbranding=1&iv_load_policy=3&playsinline=1";
const VIMEO = "title=0&byline=0&portrait=0&dnt=1";

// Video: een Bunny Stream-id (met bibliotheek-id) of een link naar YouTube of Vimeo.
export function videoEmbedUrl(videoId: string | null, bunnyLibraryId: string): string | null {
  const v = (videoId ?? "").trim();
  if (!v) return null;

  let url: URL | null = null;
  try {
    url = new URL(v);
  } catch {
    url = null;
  }

  if (url) {
    const host = url.hostname.replace(/^www\./, "");
    if (host === "youtube.com" || host === "m.youtube.com") {
      const id = url.searchParams.get("v");
      return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?${YT}` : null;
    }
    if (host === "youtu.be") {
      const id = url.pathname.slice(1);
      return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?${YT}` : null;
    }
    if (host === "vimeo.com") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}?${VIMEO}` : null;
    }
    if (host === "iframe.mediadelivery.net" || host === "player.mediadelivery.net") {
      return url.protocol === "https:" ? url.toString() : null;
    }
    return null;
  }

  if (/^[0-9a-f-]{36}$/i.test(v) && /^\d+$/.test(bunnyLibraryId)) {
    return `https://iframe.mediadelivery.net/embed/${bunnyLibraryId}/${v}`;
  }
  return null;
}

// Lestekst als alinea's; regels binnen een alinea blijven regels.
export function paragraphs(body: string | null): string[][] {
  return (body ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim().split("\n").map((l) => l.trimEnd()))
    .filter((lines) => lines.some((l) => l.trim() !== ""));
}

// Lestekst als blokken: alinea's, afbeeldingen en audio. Een bestand staat als ![bijschrift](pad) op een eigen
// alinea en moet in de map van deze les staan, zodat een les nooit bestanden van een andere les toont.
// De extensie bepaalt of het een afbeelding of audio is.
export type BodyBlock =
  | { type: "p"; lines: string[] }
  | { type: "img"; path: string; alt: string }
  | { type: "audio"; path: string; alt: string };

const AUDIO_EXT = /\.(mp3|m4a|wav|ogg)$/i;
const IMAGE_EXT = /\.(jpg|jpeg|png|webp|gif)$/i;

const IMAGE_LINE = /^!\[([^\]]*)\]\((lessen\/[\w\-./]+)\)$/;

export function bodyBlocks(body: string | null, lessonId: string): BodyBlock[] {
  return paragraphs(body).map((lines): BodyBlock => {
    const m = lines.length === 1 ? IMAGE_LINE.exec(lines[0].trim()) : null;
    if (m && m[2].startsWith(`lessen/${lessonId}/`) && !m[2].includes("..")) {
      if (AUDIO_EXT.test(m[2])) return { type: "audio", path: m[2], alt: m[1].trim() };
      if (IMAGE_EXT.test(m[2])) return { type: "img", path: m[2], alt: m[1].trim() };
    }
    return { type: "p", lines };
  });
}

// Volgorde: modules op positie, daarbinnen lessen op positie.
export function orderLessons(modules: ModuleRow[], lessons: LessonRow[]): LessonRow[] {
  const modPos = new Map(modules.map((m, i) => [m.id, [m.position ?? Number.MAX_SAFE_INTEGER, i] as const]));
  return [...lessons]
    .filter((l) => modPos.has(l.module_id))
    .sort((a, b) => {
      const [pa, ia] = modPos.get(a.module_id)!;
      const [pb, ib] = modPos.get(b.module_id)!;
      return pa - pb || ia - ib || a.position - b.position || a.title.localeCompare(b.title);
    });
}

export function nextLesson(ordered: LessonRow[], currentId: string): LessonRow | null {
  const i = ordered.findIndex((l) => l.id === currentId);
  return i >= 0 && i + 1 < ordered.length ? ordered[i + 1] : null;
}

// Voortgang over verplichte, gepubliceerde lessen.
export function progressPct(lessons: LessonRow[], progress: ProgressRow[]): number {
  const required = lessons.filter((l) => l.required && l.published);
  if (required.length === 0) return 0;
  const done = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  return Math.round((100 * required.filter((l) => done.has(l.id)).length) / required.length);
}
