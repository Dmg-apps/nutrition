import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { publicEnv } from "./env";

/**
 * Cliente con clave secreta: IGNORA RLS. Usar solo en el servidor para
 * operaciones administrativas acotadas (invitar pacientes, vincular cuentas).
 * Nunca exponer su resultado sin filtrar por la consulta del usuario actual.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Falta SUPABASE_SECRET_KEY");
  return createClient<Database>(publicEnv().url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
