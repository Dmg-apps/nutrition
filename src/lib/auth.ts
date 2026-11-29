import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type AppRole = "nutritionist" | "patient";

export interface SessionUser {
  id: string;
  email: string | null;
  role: AppRole;
  clinicId: string;
  fullName: string;
}

/**
 * Capa de acceso a datos (DAL): única fuente de verdad sobre el usuario
 * actual. Verifica el JWT (getClaims) y carga el perfil. Memoizada por petición.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, clinic_id, full_name")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (!profile) return null;

  return {
    id: profile.id,
    email: (data.claims.email as string | undefined) ?? null,
    role: profile.role as AppRole,
    clinicId: profile.clinic_id,
    fullName: profile.full_name,
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireNutritionist(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "nutritionist") redirect("/portal");
  return user;
}

export async function requirePatient(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "patient") redirect("/dashboard");
  return user;
}

export function homeFor(role: AppRole): string {
  return role === "nutritionist" ? "/dashboard" : "/portal";
}
