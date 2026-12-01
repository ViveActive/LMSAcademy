import Link from "next/link";
import Topbar from "../../topbar";
import { requireAdmin } from "@/lib/admin";
import { loginContent } from "@/lib/site-content";
import { saveLoginContent } from "../inlogpagina-actions";
import PhotoUpload from "./photo-upload";

export const instant = false;
export const metadata = { title: "Inlogpagina · Mastertrainer Academy" };

export default async function LoginContentPage({ searchParams }: { searchParams: Promise<{ opgeslagen?: string }> }) {
  const { opgeslagen } = await searchParams;
  const { supabase, email } = await requireAdmin();
  const c = await loginContent(supabase);

  return (
    <>
      <Topbar email={email} admin />
      <main>
        <p className="crumbs"><Link href="/beheer">Beheer</Link></p>
        <div className="heading-row">
          <h1>Inlogpagina</h1>
          <Link href="/inloggen" className="btn secondary" target="_blank">Bekijk de inlogpagina</Link>
        </div>
        <p className="sub">De tekst en foto links op de inlogpagina. Laat een veld leeg om het weg te laten.</p>
        {opgeslagen && <p className="msg ok">Opgeslagen.</p>}

        <form action={saveLoginContent} className="card section">
          <label htmlFor="login_title">Titel</label>
          <input id="login_title" name="login_title" maxLength={120} defaultValue={c.title} />
          <label htmlFor="login_tagline">Ondertitel</label>
          <input id="login_tagline" name="login_tagline" maxLength={200} defaultValue={c.tagline} />
          <label htmlFor="login_points">Punten met vinkje (één per regel, maximaal 8)</label>
          <textarea id="login_points" name="login_points" rows={5} maxLength={1000} defaultValue={c.points.join("\n")} />
          <label htmlFor="login_pill">Slogan</label>
          <input id="login_pill" name="login_pill" maxLength={200} defaultValue={c.pill} />
          <label>Achtergrondfoto</label>
          <PhotoUpload current={c.photoPath} currentUrl={c.photoUrl} />
          <button type="submit">Opslaan</button>
        </form>
      </main>
    </>
  );
}
