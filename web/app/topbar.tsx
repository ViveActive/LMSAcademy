import Link from "next/link";

export default function Topbar({ email, admin = false }: { email: string; admin?: boolean }) {
  return (
    <header className="topbar">
      <strong>Mastertrainer Academy</strong>
      <nav>
        <Link href="/opleidingen">Opleidingen</Link>
        {admin && <Link href="/beheer">Beheer</Link>}
        <Link href="/wachtwoord">Wachtwoord</Link>
        <form action="/uitloggen" method="post">
          <button type="submit" className="link" title={email}>Uitloggen</button>
        </form>
      </nav>
    </header>
  );
}
