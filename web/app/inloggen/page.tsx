import { Suspense } from "react";
import LoginForm from "./login-form";

export const metadata = { title: "Inloggen · Mastertrainer Academy" };

export default function LoginPage() {
  return (
    <main>
      <div className="card narrow">
        <h1>Inloggen</h1>
        <p className="sub">Mastertrainer Academy</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
