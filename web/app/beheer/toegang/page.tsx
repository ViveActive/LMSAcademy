import Link from "next/link";
import Topbar from "../../topbar";
import { requireAdmin } from "@/lib/admin";
import { describePeriod, type AccessPeriod } from "@/lib/access-period";
import { saveAccessPeriod } from "../toegang-actions";

export const instant = false;
export const metadata = { title: "Toegangsniveaus · Mastertrainer Academy" };

type Row = AccessPeriod & { id: string; name: string };

export default async function AccessLevelsPage({ searchParams }: {
  searchParams: Promise<{ opgeslagen?: string; fout?: string; open?: string }>;
}) {
  const { opgeslagen, fout, open } = await searchParams;
  const { supabase, email } = await requireAdmin();
  const [groups, members] = await Promise.all([
    supabase.from("groups").select("id, name, access_days, access_from, access_until").eq("hidden", false).order("name"),
    supabase.from("memberships").select("group_id").is("until", null),
  ]);
  const rows = (groups.data ?? []) as Row[];
  const counts = new Map<string, number>();
  for (const m of members.data ?? []) counts.set(m.group_id as string, (counts.get(m.group_id as string) ?? 0) + 1);

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumbs"><Link href="/beheer">Beheer</Link></p>
        <h1>Toegangsniveaus</h1>
        <p className="sub">Stel per toegangsniveau in hoe lang leden toegang hebben tot de opleidingen en kanalen van die groep.</p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}
        {fout && <p className="msg error">{fout}</p>}

        {rows.length === 0 && <div className="card"><p className="muted">Er zijn nog geen toegangsniveaus.</p></div>}
        {rows.map((g) => (
          <details key={g.id} id={`groep-${g.id}`} className="card channel-row" open={open === g.id}>
            <summary>
              <span className="channel-row-name">{g.name}</span>
              <span className="muted small">{describePeriod(g)} · {counts.get(g.id) ?? 0} leden</span>
              <span className="channel-row-edit" aria-label="Bewerken" title="Bewerken">✎</span>
            </summary>
            <form action={saveAccessPeriod} className="channel-row-form">
              <input type="hidden" name="group_id" value={g.id} />
              <label htmlFor={`d-${g.id}`}>Aantal dagen toegang</label>
              <input id={`d-${g.id}`} name="access_days" type="number" min={1} max={36500} inputMode="numeric"
                defaultValue={g.access_days ?? ""} placeholder="Leeg = onbeperkt" />
              <p className="note">Telt vanaf de dag dat het lid aan dit toegangsniveau is toegevoegd.</p>
              <div className="field-pair">
                <div>
                  <label htmlFor={`f-${g.id}`}>Begindatum</label>
                  <input id={`f-${g.id}`} name="access_from" type="date" defaultValue={g.access_from ?? ""} />
                </div>
                <div>
                  <label htmlFor={`u-${g.id}`}>Einddatum (t/m)</label>
                  <input id={`u-${g.id}`} name="access_until" type="date" defaultValue={g.access_until ?? ""} />
                </div>
              </div>
              <p className="note">Leeg laten = geen beperking. Vul je zowel dagen als datums in, dan gelden ze allebei. Beheerders houden altijd toegang.</p>
              <button type="submit">Opslaan</button>
            </form>
          </details>
        ))}
      </main>
    </>
  );
}
