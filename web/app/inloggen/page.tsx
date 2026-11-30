import Image from "next/image";
import { Suspense } from "react";
import LoginForm from "./login-form";

export const metadata = { title: "Inloggen · Mastertrainer Academy" };

export default function LoginPage() {
  return (
    <main>
      <div className="card narrow">
        <Image src="/logo.png" alt="Mastertrainer Academy" width={120} height={120} className="login-logo" priority />
        <h1>Inloggen</h1>
        <p className="sub">Mastertrainer Academy</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
      <p className="powered on-light">Powered by <strong>Traqx</strong> software</p>
    </main>
  );
}
