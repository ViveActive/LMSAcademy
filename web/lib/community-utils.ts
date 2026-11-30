// Pure hulpfuncties voor de community: geen database, makkelijk te testen.

export const EMOJIS = ["👍", "❤️", "🔥", "👏", "💪", "😂"] as const;
export type Emoji = (typeof EMOJIS)[number];
export function isEmoji(v: string): v is Emoji {
  return (EMOJIS as readonly string[]).includes(v);
}

export type MediaKind = "afbeelding" | "video" | "audio";
export const MEDIA_LABEL: Record<MediaKind, string> = { afbeelding: "Foto", video: "Video", audio: "Geluid" };

// Bestanden die je in een kanaal kunt posten: extensie, soort en maximale grootte.
const MB = 1024 * 1024;
export const POST_MEDIA: Record<string, { ext: string; kind: MediaKind; max: number }> = {
  "image/jpeg": { ext: "jpg", kind: "afbeelding", max: 10 * MB },
  "image/png": { ext: "png", kind: "afbeelding", max: 10 * MB },
  "image/webp": { ext: "webp", kind: "afbeelding", max: 10 * MB },
  "image/gif": { ext: "gif", kind: "afbeelding", max: 10 * MB },
  "video/mp4": { ext: "mp4", kind: "video", max: 50 * MB },
  "video/webm": { ext: "webm", kind: "video", max: 50 * MB },
  "video/quicktime": { ext: "mov", kind: "video", max: 50 * MB },
  "audio/mpeg": { ext: "mp3", kind: "audio", max: 50 * MB },
  "audio/mp4": { ext: "m4a", kind: "audio", max: 50 * MB },
  "audio/x-m4a": { ext: "m4a", kind: "audio", max: 50 * MB },
  "audio/wav": { ext: "wav", kind: "audio", max: 50 * MB },
  "audio/x-wav": { ext: "wav", kind: "audio", max: 50 * MB },
  "audio/ogg": { ext: "ogg", kind: "audio", max: 50 * MB },
  "audio/webm": { ext: "webm", kind: "audio", max: 50 * MB },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: string): boolean {
  return UUID.test(v);
}

// Een bestand hoort bij een bericht als het in de eigen map van dit kanaal staat, met een bekende extensie.
export function postMediaPath(path: string, channelId: string, userId: string): MediaKind | null {
  const m = /^kanalen\/([0-9a-f-]{36})\/([0-9a-f-]{36})\/[\w-]+\.([a-z0-9]{2,5})$/i.exec(path);
  if (!m || m[1] !== channelId || m[2] !== userId) return null;
  const hit = Object.values(POST_MEDIA).find((t) => t.ext === m[3].toLowerCase());
  return hit ? hit.kind : null;
}

// Emoji's per bericht samenvatten: aantal per emoji in vaste volgorde, en of je hem zelf gaf.
export type ReactionRow = { post_id: string; user_id: string; emoji: string };
export type ReactionSummary = { emoji: Emoji; count: number; mine: boolean };
export function summarizeReactions(rows: ReactionRow[], userId: string): Map<string, ReactionSummary[]> {
  const out = new Map<string, ReactionSummary[]>();
  for (const r of rows) {
    if (!isEmoji(r.emoji)) continue;
    const list = out.get(r.post_id) ?? [];
    let s = list.find((x) => x.emoji === r.emoji);
    if (!s) list.push((s = { emoji: r.emoji, count: 0, mine: false }));
    s.count += 1;
    if (r.user_id === userId) s.mine = true;
    out.set(r.post_id, list);
  }
  for (const list of out.values()) list.sort((a, b) => EMOJIS.indexOf(a.emoji) - EMOJIS.indexOf(b.emoji));
  return out;
}

// Tijd bij een bericht: "zojuist", "5 min geleden", "3 uur geleden", anders datum en tijd.
export function postTime(iso: string, now = new Date()): string {
  const t = new Date(iso);
  const min = Math.floor((now.getTime() - t.getTime()) / 60000);
  if (min < 1) return "zojuist";
  if (min < 60) return `${min} min geleden`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} uur geleden`;
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam",
    ...(t.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  }).format(t);
}

// Initialen voor het rondje bij een bericht.
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}
