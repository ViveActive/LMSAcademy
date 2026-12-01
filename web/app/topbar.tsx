import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/academy";
import SideNav from "./side-nav";

// Vast menu aan de linkerkant: e-learning, de kanalen van je groepen en de rest van het menu.
// De naam Topbar is gebleven zodat alle pagina's hem ongewijzigd gebruiken.
// Of iemand beheerder is bepaalt het menu zelf, zodat Beheer op elke pagina zichtbaar is.
export default async function Topbar({ email }: { email: string; admin?: boolean }) {
  const supabase = await createClient();
  const [{ data }, admin] = await Promise.all([
    supabase.from("channels").select("id, name, layout").order("position").order("name"),
    isAdmin(supabase),
  ]);
  const channels = (data ?? []) as { id: string; name: string; layout: string }[];
  return <SideNav email={email} admin={admin} channels={channels} />;
}
