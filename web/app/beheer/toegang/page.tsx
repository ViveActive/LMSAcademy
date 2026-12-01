import Link from "next/link";
import Topbar from "../../topbar";
import { requireAdmin } from "@/lib/admin";
import { describePeriod, type AccessPeriod } from "@/lib/access-period";
import { headers } from "next/headers";
import { addMember, endMembership, saveAccessPeriod, setSignup } from "../toegang-actions";
import CopyLink from "./copy-link";

export const instant = false;
export const metadata = { title: "Toegangsniveaus · Mastertrainer Academy" };

type Row = AccessPeriod & { id: string; name: string; signup_code: string | null; signup_open: boolean };
type Member = { member_id: string; group_id: string; until: string | null; members: { email: string | null; first_name: string | null; last_name: string | null } | null };

export default async function AccessLevelsPage({ searchParams }: {
  searchParams: Promise<{ opgeslagen?: string; fout?: string; open?: string; toegevoegd?: string; bestond?: string }>;
}) {
  const { opgeslagen, fout, open, toegevoegd, bestond } = await searchParams;
  const { supabase, email } = await requireAdmin();
  const [groups, members] = await Promise.all([
    supabase.from("groups").select("id, name, access_days, access_from, access_until, signup_code, signup_open").eq("hidden", false).order("name"),
    supabase.from("memberships").select("member_id, group_id, until, members(email, first_name, last_name)").or(`until.is.null,until.gt."${new Date().toISOString()}"`),
  ]);
  const rows = (groups.data ?? []) as Row[];
  const byGroup = new Map<string, Member[]>();
  for (const m of (members.data ?? []) as unknown as Member[]) {
    byGroup.set(m.group_id, [...(byGroup.get(m.group_id) ?? []), m]);
  }
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const nameOf = (m: Member) => [m.members?.first_name, m.members?.last_name].filter(Boolean).join(" ") || m.members?.email || m.member_id;

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumbs"><Link href="/beheer">Beheer</Link></p>
        <h1>Toegangsniveaus</h1>
        <p className="sub">Per toegangsniveau: hoe lang leden toegang hebben, wie er lid is, leden toevoegen en een aanmeldlink voor groepen.</p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}
        {toegevoegd && <p className="msg ok">Lid toegevoegd. Diegene kan nu op de inlogpagina een inloglink aanvragen.</p>}
        {bestond && <p className="msg ok">Dit lid zat al in dit toegangsniveau.</p>}
        {fout && <p className="msg error">{fout}</p>}

        {rows.length === 0 && <div className="card"><p className="muted">Er zijn nog geen toegangsniveaus.</p></div>}
        {rows.map((g) => (
          <details key={g.id} id={`groep-${g.id}`} className="card channel-row" open={open === g.id}>
            <summary>
              <span className="channel-row-name">{g.name}</span>
              <span className="muted small">{describePeriod(g)} · {(byGroup.get(g.id) ?? []).length} leden{g.signup_open ? " · aanmeldlink aan" : ""}</span>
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
              <button type="submit">Periode opslaan</button>
            </form>

            <div className="channel-row-form">
              <h3>Aanmeldlink</h3>
              {g.signup_open && g.signup_code ? (
                <>
                  <p className="note">Deel deze link met een groep. Wie het formulier invult, wordt lid van {g.name}.</p>
                  <CopyLink url={`${origin}/aanmelden/${g.signup_code}`} />
                  <div className="badges">
                    <form action={setSignup}><input type="hidden" name="group_id" value={g.id} /><input type="hidden" name="open" value="0" /><button type="submit" className="secondary">Link uitzetten</button></form>
                    <form action={setSignup}><input type="hidden" name="group_id" value={g.id} /><input type="hidden" name="renew" value="1" /><button type="submit" className="link small">Nieuwe link maken (oude werkt dan niet meer)</button></form>
                  </div>
                </>
              ) : (
                <form action={setSignup}>
                  <input type="hidden" name="group_id" value={g.id} /><input type="hidden" name="open" value="1" />
                  <p className="note">Met een aanmeldlink kan een groep zichzelf aanmelden via een formulier.</p>
                  <button type="submit" className="secondary">Aanmeldlink aanzetten</button>
                </form>
              )}
            </div>

            <form action={addMember} className="channel-row-form">
              <h3>Lid toevoegen</h3>
              <input type="hidden" name="group_id" value={g.id} />
              <div className="field-pair">
                <div><label htmlFor={`fn-${g.id}`}>Voornaam</label><input id={`fn-${g.id}`} name="first_name" maxLength={100} /></div>
                <div><label htmlFor={`ln-${g.id}`}>Achternaam</label><input id={`ln-${g.id}`} name="last_name" maxLength={100} /></div>
              </div>
              <label htmlFor={`em-${g.id}`}>E-mailadres</label>
              <input id={`em-${g.id}`} name="email" type="email" required maxLength={254} />
              <button type="submit">Toevoegen</button>
            </form>

            <div className="channel-row-form">
              <h3>Leden ({(byGroup.get(g.id) ?? []).length})</h3>
              {(byGroup.get(g.id) ?? []).length === 0 ? <p className="muted small">Nog geen leden.</p> : (
                <ul className="member-list">
                  {(byGroup.get(g.id) ?? []).sort((a, b) => nameOf(a).localeCompare(nameOf(b), "nl")).map((m) => (
                    <li key={m.member_id}>
                      <span><strong>{nameOf(m)}</strong>{m.members?.email && <span className="muted small"> · {m.members.email}</span>}</span>
                      <form action={endMembership}>
                        <input type="hidden" name="group_id" value={g.id} />
                        <input type="hidden" name="member_id" value={m.member_id} />
                        <button type="submit" className="link danger small" title="Uit dit toegangsniveau halen">Verwijderen</button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        ))}
      </main>
    </>
  );
}
