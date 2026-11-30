// Pure hulpfuncties voor het beheer: geen database, makkelijk te testen.

// Leesbare id uit een naam, met een kort willekeurig achtervoegsel zodat dubbele namen kunnen.
export function slugId(name: string, suffix: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return `${base || "item"}-${suffix}`;
}

// Opslagpad voor een pdf bij een les: veilige bestandsnaam, uniek door het tijdstip.
export function lessonFilePath(lessonId: string, fileName: string, now: number): string {
  const stem = fileName.replace(/\.[a-z0-9]{1,5}$/i, "");
  const safe = slugId(stem, String(now)).replace(/^item-/, "bestand-");
  return `lessen/${lessonId}/${safe}.pdf`;
}

// Nieuwe positie achteraan een lijst.
export function nextPosition(positions: (number | null)[]): number {
  return positions.reduce<number>((max, p) => Math.max(max, p ?? 0), 0) + 1;
}

// Buur om mee te wisselen bij omhoog/omlaag; null als het item al bovenaan of onderaan staat.
export function swapTarget<T extends { id: string }>(items: T[], id: string, dir: "op" | "neer"): T | null {
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const j = dir === "op" ? i - 1 : i + 1;
  return j >= 0 && j < items.length ? items[j] : null;
}
