import Image from "next/image";
import Link from "next/link";

export default function Topbar({ email, admin = false }: { email: string; admin?: boolean }) {
  return (
    <header className="topbar">
      <Link href="/opleidingen" className="brand">
        <Image src="/logo.png" alt="" width={36} height={36} priority />
        <span>Mastertrainer Academy</span>
      </Link>
      <nav>
        <Link href="/opleidingen">Opleidingen</Link>
        <Link href="/kanalen">Community</Link>
        {admin && <Link href="/beheer">Beheer</Link>}
        <Link href="/wachtwoord">Wachtwoord</Link>
        <form action="/uitloggen" method="post">
          <button type="submit" className="link" title={email}>Uitloggen</button>
        </form>
      </nav>
    </header>
  );
}
