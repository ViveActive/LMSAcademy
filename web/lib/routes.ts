// Pagina's die zonder login bereikbaar zijn.
const PUBLIC_PATHS = ["/inloggen", "/auth/callback", "/aanmelden"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

// Alleen interne paden als doel na inloggen, zodat een link niet naar een andere site kan sturen.
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/opleidingen";
  return next;
}
