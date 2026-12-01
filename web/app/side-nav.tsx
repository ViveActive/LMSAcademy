"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Props = { email: string; admin: boolean; channels: { id: string; name: string; layout: string }[] };

export default function SideNav({ email, admin, channels }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(path);
  // Na het kiezen van een pagina klapt het menu op de telefoon weer dicht.
  if (open && openedAt !== path) setOpen(false);

  const current = (href: string, exact = false) =>
    (exact ? path === href : path === href || path.startsWith(`${href}/`)) ? "page" : undefined;
  const learning = path.startsWith("/opleidingen") || path.startsWith("/les/") || path.startsWith("/toets/") || path.startsWith("/certificaat/");

  return (
    <aside className={open ? "sidebar open" : "sidebar"}>
      <div className="sidebar-head">
        <Link href="/opleidingen" className="brand">
          <Image src="/logo.png" alt="" width={40} height={40} priority />
          <span>Mastertrainer{" "}<br />Academy</span>
        </Link>
        <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="hoofdmenu"
          onClick={() => { setOpen(!open); setOpenedAt(path); }}>
          {open ? "Sluiten" : "Menu"}
        </button>
      </div>

      <nav id="hoofdmenu" className="sidebar-nav" aria-label="Hoofdmenu">
        <p className="nav-label">E-learning</p>
        <Link href="/opleidingen" aria-current={learning ? "page" : undefined}><span aria-hidden="true">🎓</span> Opleidingen</Link>

        <p className="nav-label"><Link href="/kanalen" className="label-link" aria-current={current("/kanalen", true)}>Community</Link></p>
        {channels.length === 0 ? (
          <p className="nav-empty">Nog geen kanalen</p>
        ) : (
          channels.map((c) => (
            <Link key={c.id} href={`/kanalen/${c.id}`} aria-current={current(`/kanalen/${c.id}`)} className="channel-link">
              <span aria-hidden="true">{c.layout === "moodboard" ? "▦" : "#"}</span> {c.name}
            </Link>
          ))
        )}

        <div className="nav-bottom">
          {admin && <Link href="/beheer" aria-current={current("/beheer")}><span aria-hidden="true">⚙️</span> Beheer</Link>}
          <Link href="/wachtwoord" aria-current={current("/wachtwoord")}><span aria-hidden="true">🔑</span> Wachtwoord</Link>
          <form action="/uitloggen" method="post">
            <button type="submit" className="nav-logout" title={email}><span aria-hidden="true">↩</span> Uitloggen</button>
          </form>
          <p className="nav-email" title={email}>{email}</p>
          <p className="powered">Powered by <strong>Traqx</strong> software</p>
        </div>
      </nav>
    </aside>
  );
}
