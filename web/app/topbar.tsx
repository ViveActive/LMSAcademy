import Link from "next/link";

export default function Topbar({ email }: { email: string }) {
  return (
    <header className="topbar">
      <strong>Mastertrainer Academy</strong>
      <nav>
        <Link href="/opleidingen">Opleidingen</Link>
        <Link href="/wachtwoord">Wachtwoord</Link>
        <form action="/uitloggen" method="post">
          <button type="submit" className="link" title={email}>Uitloggen</button>
        </form>
      </nav>
    </header>
  );
}
