import { redirect } from "next/navigation";

// De proxy stuurt niet-ingelogde bezoekers al naar /inloggen.
export default function Home() {
  redirect("/opleidingen");
}
