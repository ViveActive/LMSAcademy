import Link from "next/link";
import Topbar from "../../topbar";
import { requireAdmin } from "@/lib/admin";
import { createChannel, createGroupChannels, deleteChannel, updateChannel } from "../kanalen-actions";

export const instant = false;
export const metadata = { title: "Community beheren · Mastertrainer Academy" };

type Row = { id: string; name: string; description: string | null; members_can_post: boolean; layout: string };

export default async function AdminChannelsPage({ searchParams }: { searchParams: Promise<{ opgeslagen?: string; open?: string }> }) {
  const { opgeslagen, open } = await searchParams;
  const { supabase, email } = await requireAdmin();
  const [channels, groups, links, counts] = await Promise.all([
    supabase.from("channels").select("id, name, description, members_can_post, layout").order("position").order("name"),
    supabase.from("groups").select("id, name").eq("hidden", false).order("name"),
    supabase.from("channel_groups").select("channel_id, group_id"),
    supabase.from("posts").select("channel_id"),
  ]);
  const rows = (channels.data ?? []) as Row[];
  const allGroups = (groups.data ?? []) as { id: string; name: string }[];
  const linked = new Map<string, Set<string>>();
  for (const l of links.data ?? []) {
    const set = linked.get(l.channel_id as string) ?? new Set<string>();
    set.add(l.group_id as string);
    linked.set(l.channel_id as string, set);
  }
  const posts = new Map<string, number>();
  for (const p of counts.data ?? []) posts.set(p.channel_id as string, (posts.get(p.channel_id as string) ?? 0) + 1);
  const covered = new Set([...linked.values()].flatMap((s) => [...s]));
  const uncovered = allGroups.filter((g) => !covered.has(g.id));

  const groupChecks = (selected: Set<string>) => (
    <div className="checks">
      {allGroups.map((g) => (
        <label key={g.id} className="checkbox">
          <input type="checkbox" name="group_id" value={g.id} defaultChecked={selected.has(g.id)} /> {g.name}
        </label>
      ))}
    </div>
  );

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumbs"><Link href="/beheer">Beheer</Link></p>
        <h1>Community</h1>
        <p className="sub">Elk kanaal hoort bij een of meer groepen. Alleen leden van die groepen zien het kanaal.</p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}

        {uncovered.length > 0 && (
          <form action={createGroupChannels} className="card section">
            <h2>Snel starten</h2>
            <p className="muted">{uncovered.length === 1 ? "1 groep heeft" : `${uncovered.length} groepen hebben`} nog geen kanaal: {uncovered.map((g) => g.name).join(", ")}.</p>
            <button type="submit" className="secondary">Maak voor elke groep een kanaal</button>
          </form>
        )}

        {rows.map((c) => (
          <details key={c.id} id={`kanaal-${c.id}`} className="card channel-row" open={open === c.id}>
            <summary>
              <span className="channel-row-name">{c.layout === "moodboard" ? "▦" : "#"} {c.name}</span>
              <span className="muted small">{(posts.get(c.id) ?? 0) === 1 ? "1 bericht" : `${posts.get(c.id) ?? 0} berichten`}</span>
              <span className="channel-row-edit" aria-label="Bewerken" title="Bewerken">✎</span>
            </summary>
            <form action={updateChannel} className="channel-row-form">
              <input type="hidden" name="channel_id" value={c.id} />
              <p className="small"><Link href={`/kanalen/${c.id}`}>Open kanaal</Link></p>
              <label htmlFor={`n-${c.id}`}>Naam</label>
              <input id={`n-${c.id}`} name="name" defaultValue={c.name} required maxLength={200} />
              <label htmlFor={`d-${c.id}`}>Omschrijving</label>
              <input id={`d-${c.id}`} name="description" defaultValue={c.description ?? ""} maxLength={500} />
              <label htmlFor={`l-${c.id}`}>Weergave</label>
              <select id={`l-${c.id}`} name="layout" defaultValue={c.layout}>
                <option value="chat">Chat: berichten onder elkaar</option>
                <option value="moodboard">Moodboard: foto&apos;s en video&apos;s in een raster</option>
              </select>
              <label className="checkbox"><input type="checkbox" name="members_can_post" defaultChecked={c.members_can_post} /> Leden mogen zelf berichten plaatsen</label>
              <label>Groepen</label>
              {groupChecks(linked.get(c.id) ?? new Set())}
              <button type="submit">Opslaan</button>
            </form>
            <form action={deleteChannel} className="tools">
              <input type="hidden" name="channel_id" value={c.id} />
              <button type="submit" className="link danger">Kanaal met alle berichten verwijderen</button>
            </form>
          </details>
        ))}

        <form action={createChannel} className="card section new-channel">
          <h2>Nieuw kanaal</h2>
          <label htmlFor="name">Naam</label>
          <input id="name" name="name" required maxLength={200} placeholder="Bijvoorbeeld: Mastertrainers 2027" />
          <label htmlFor="description">Omschrijving</label>
          <input id="description" name="description" maxLength={500} placeholder="Waar gaat dit kanaal over?" />
          <label htmlFor="layout">Weergave</label>
          <select id="layout" name="layout" defaultValue="chat">
            <option value="chat">Chat: berichten onder elkaar</option>
            <option value="moodboard">Moodboard: foto&apos;s en video&apos;s in een raster</option>
          </select>
          <label className="checkbox"><input type="checkbox" name="members_can_post" defaultChecked /> Leden mogen zelf berichten plaatsen</label>
          <label>Groepen</label>
          {groupChecks(new Set())}
          <button type="submit">Kanaal aanmaken</button>
          <p className="note">Zet &ldquo;Leden mogen zelf berichten plaatsen&rdquo; uit voor een aankondigingenkanaal: dan post alleen de academy en reageren leden.</p>
        </form>
      </main>
    </>
  );
}
