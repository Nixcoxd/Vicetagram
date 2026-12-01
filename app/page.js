import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../lib/supabase/server";
import VicetagramClient from "../components/VicetagramClient";

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return <VicetagramClient />;
}
