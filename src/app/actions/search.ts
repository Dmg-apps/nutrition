"use server";

import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export interface PatientHit {
  id: string;
  name: string;
  archived: boolean;
}

/** Búsqueda rápida para la paleta ⌘K. RLS limita a la consulta del usuario. */
export async function searchPatients(query: string): Promise<PatientHit[]> {
  await requireNutritionist();
  const term = query.trim().slice(0, 60).replace(/[%_,()]/g, " ");
  const supabase = await createClient();
  let q = supabase.from("patients").select("id, first_name, last_name, archived_at").order("last_name").limit(8);
  if (term) {
    const like = `%${term}%`;
    q = q.or(`first_name.ilike.${like},last_name.ilike.${like},email.ilike.${like}`);
  } else {
    q = q.is("archived_at", null).order("updated_at", { ascending: false });
  }
  const { data } = await q;
  return (data ?? []).map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}`, archived: !!p.archived_at }));
}
