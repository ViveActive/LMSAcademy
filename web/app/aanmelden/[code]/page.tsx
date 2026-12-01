import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import SignupForm from "./signup-form";

export const instant = false;
export const metadata = { title: "Aanmelden · Mastertrainer Academy" };

// Openbare aanmeldpagina voor een groep (toegangsniveau), via de link die de beheerder deelt.
export default async function SignupPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = await createClient();
  const { data: group } = await supabase.rpc("signup_group_name", { p_code: code.slice(0, 64) });

  return (
    <main>
      <div className="card narrow">
        <Image src="/logo.png" alt="Mastertrainer Academy" width={120} height={120} className="login-logo" priority />
        {group ? (
          <>
            <h1>Aanmelden</h1>
            <p className="sub">Word lid van <strong>{group as string}</strong> in de Mastertrainer Academy.</p>
            <SignupForm code={code} />
          </>
        ) : (
          <>
            <h1>Link werkt niet</h1>
            <p className="sub">Deze aanmeldlink is niet (meer) geldig. Vraag de academy om een nieuwe link.</p>
            <p className="note"><Link href="/inloggen">Heb je al een account? Log in</Link></p>
          </>
        )}
      </div>
      <p className="powered on-light">Powered by <strong>Traqx</strong> software</p>
    </main>
  );
}
