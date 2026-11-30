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
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600&display=swap" />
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
            <div className="band" /><div className="frame" />
            <div className="content">
              <div className="brand-line">Mastertrainer Academy</div>
              <h2>CERTIFICAAT</h2>
              <p className="intro">Hierbij verklaren wij dat</p>
              <div className="name">{name}</div>
              <p className="course-intro">met succes de opleiding heeft afgerond</p>
              <div className="course">{c.course ?? c.certificate_name}</div>
              <div className="footer">
                <div className="sig"><div className="val">{formatDateNl(c.issued_at)}</div><div className="line">Datum</div><div className="role">van afronding</div></div>
                {/* eslint-disable-next-line @next/next/no-img-element -- moet ook in de printversie scherp blijven */}
                <img className="cert-logo" src="/logo-groot.png" alt="Mastertrainer Academy" />
                <div className="sig"><div className="val" /><div className="line">Maarten Schaapherder</div><div className="role">Principal, Mastertrainer Academy</div></div>
              </div>
            </div>
            <div className="certno">Certificaatnummer {c.code}</div>
          </div>
        </Fit>
      </main>
    </>
  );
}
