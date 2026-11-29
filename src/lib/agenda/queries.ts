import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function activePatientOptions(): Promise<Array<{ id: string; name: string }>> {
  const supabase = await createClient();
  const { data } = await supabase.from("patients").select("id, first_name, last_name").is("archived_at", null).order("last_name").order("first_name");
  return (data ?? []).map((p) => ({ id: p.id, name: `${p.last_name}, ${p.first_name}` }));
}
