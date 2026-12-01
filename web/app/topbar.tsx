import { createClient } from "@/lib/supabase/server";
import SideNav from "./side-nav";

// Vast menu aan de linkerkant: e-learning, de kanalen van je groepen en de rest van het menu.
// De naam Topbar is gebleven zodat alle pagina's hem ongewijzigd gebruiken.
export default async function Topbar({ email, admin = false }: { email: string; admin?: boolean }) {
  const supabase = await createClient();
  const { data } = await supabase.from("channels").select("id, name, layout").order("position").order("name");
  const channels = (data ?? []) as { id: string; name: string; layout: string }[];
  return <SideNav email={email} admin={admin} channels={channels} />;
}
