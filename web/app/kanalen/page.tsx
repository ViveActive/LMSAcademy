import Link from "next/link";
import Topbar from "../topbar";
import { requireUser } from "@/lib/user";
import { isAdmin } from "@/lib/academy";
import { lastPostTimes, listChannels } from "@/lib/community";
import { postTime } from "@/lib/community-utils";

export const instant = false;
export const metadata = { title: "Community · Mastertrainer Academy" };

export default async function ChannelsPage() {
  const { supabase, email } = await requireUser();
  const [channels, admin] = await Promise.all([listChannels(supabase), isAdmin(supabase)]);
  const last = await lastPostTimes(supabase, channels.map((c) => c.id));
  const now = new Date();

  return (
    <>
      <Topbar email={email} admin={admin} />
      <main>
        <h1>Community</h1>
        <p className="sub">Deel ervaringen, vragen en successen met je groep.</p>
        {channels.length === 0 ? (
          <div className="card">
            <p>{admin ? "Er zijn nog geen kanalen. Maak ze aan onder Beheer, Community." : "Er zijn nog geen kanalen voor jouw groep."}</p>
          </div>
        ) : (
          <ul className="list">
            {channels.map((c) => (
              <li key={c.id}>
                <Link href={`/kanalen/${c.id}`} className="card row channel-row">
                  <span className="channel-icon" aria-hidden="true">{c.layout === "moodboard" ? "▦" : "#"}</span>
                  <div className="grow">
                    <span className="title">{c.name}</span>
                    {c.description && <p className="muted small">{c.description}</p>}
                  </div>
                  <span className="muted small">{last.has(c.id) ? postTime(last.get(c.id)!, now) : "Nog stil"}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
