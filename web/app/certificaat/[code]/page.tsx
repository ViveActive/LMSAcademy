import Link from "next/link";
import { notFound } from "next/navigation";
import Topbar from "../../topbar";
import { requireUser } from "@/lib/user";
import { isAdmin } from "@/lib/academy";
import { formatDateNl } from "@/lib/exam-utils";
import Fit from "./fit";
import PrintButton from "./print-button";
import "./certificaat.css";

export const instant = false;

type Cert = { code: string; issued_at: string; valid_until: string | null; name: string; email: string | null; course: string | null; certificate_name: string | null };

export default async function CertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^MTA-\d{4}-\d{4,}$/.test(code)) notFound();
  const { supabase, email } = await requireUser();
  const [{ data }, admin] = await Promise.all([supabase.rpc("certificate_view", { p_code: code }), isAdmin(supabase)]);
  if (!data) notFound();
  const c = data as Cert;
  const name = c.name || c.email || "";

  return (
    <>
      <Topbar email={email} admin={admin} />
      {/* eslint-disable-next-line @next/next/no-page-custom-font -- lettertypen alleen voor het certificaat */}
      <link rel="stylesheet" precedence="default"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
      <main>
        <div className="no-print">
          <p className="crumb"><Link href="/opleidingen">Opleidingen</Link></p>
          <h1>Je certificaat</h1>
          <p className="sub">
            {c.course ?? c.certificate_name} · behaald op {formatDateNl(c.issued_at)}
            {c.valid_until ? ` · geldig tot ${formatDateNl(c.valid_until)}` : ""}
          </p>
          <div className="lesson-actions"><PrintButton /></div>
          <p className="muted small">Kies bij het printen &quot;Opslaan als pdf&quot; om het certificaat als bestand te bewaren.</p>
        </div>
        <Fit>
          <div className="cert">
            <div className="cert-side">
              {/* eslint-disable-next-line @next/next/no-img-element -- moet ook in de printversie scherp blijven */}
              <img src="/logo-groot.png" alt="Mastertrainer Academy" />
              <div className="no">CERTIFICAATNUMMER<b>{c.code}</b></div>
            </div>
            <div className="cert-main">
              <div className="label">Certificaat</div>
              <h2>Bewijs van<br />afronding</h2>
              <p className="to">Uitgereikt aan</p>
              <div className="name">{name}</div>
              <div className="bar" />
              <p className="for">voor het met succes afronden van de opleiding</p>
              <div className="course">{c.course ?? c.certificate_name}</div>
              <div className="meta">
                <div><div className="k">Datum</div><div className="v">{formatDateNl(c.issued_at)}</div></div>
                {c.valid_until && <div><div className="k">Geldig tot</div><div className="v">{formatDateNl(c.valid_until)}</div></div>}
                <div className="sign"><div className="line">Maarten Schaapherder</div><div className="role">Mastertrainer Academy</div></div>
              </div>
            </div>
          </div>
        </Fit>
      </main>
    </>
  );
}
