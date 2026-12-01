// Toegangsperiode per toegangsniveau: aantal dagen vanaf inschrijving en/of een begin- en einddatum.

export type AccessPeriod = { access_days: number | null; access_from: string | null; access_until: string | null };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(v: string): boolean {
  if (!DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

// Leest de formuliervelden. Geeft een foutmelding terug als iets niet klopt.
export function parsePeriod(days: string, from: string, until: string): AccessPeriod | { error: string } {
  const d = days.trim(), f = from.trim(), u = until.trim();
  let access_days: number | null = null;
  if (d !== "") {
    if (!/^\d+$/.test(d) || Number(d) < 1 || Number(d) > 36500) return { error: "Vul bij dagen een heel getal van 1 tot 36500 in." };
    access_days = Number(d);
  }
  if (f !== "" && !validDate(f)) return { error: "De begindatum klopt niet." };
  if (u !== "" && !validDate(u)) return { error: "De einddatum klopt niet." };
  if (f !== "" && u !== "" && f > u) return { error: "De einddatum ligt voor de begindatum." };
  return { access_days, access_from: f || null, access_until: u || null };
}

const fmt = (v: string) =>
  new Date(`${v}T12:00:00Z`).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Amsterdam" });

// Korte omschrijving voor in de lijst, bijvoorbeeld "365 dagen · 1 jan 2027 t/m 31 dec 2027".
export function describePeriod(p: AccessPeriod): string {
  const parts: string[] = [];
  if (p.access_days) parts.push(p.access_days === 1 ? "1 dag" : `${p.access_days} dagen`);
  if (p.access_from && p.access_until) parts.push(`${fmt(p.access_from)} t/m ${fmt(p.access_until)}`);
  else if (p.access_from) parts.push(`vanaf ${fmt(p.access_from)}`);
  else if (p.access_until) parts.push(`t/m ${fmt(p.access_until)}`);
  return parts.length ? parts.join(" · ") : "Onbeperkt";
}
