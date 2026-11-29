"use server";

import { revalidatePath } from "next/cache";
import { requireNutritionist } from "@/lib/auth";
import { googleConfig } from "@/lib/google/calendar";
import { decryptSecret } from "@/lib/google/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionState } from "@/lib/validation";

export async function disconnectGoogle(): Promise<ActionState> {
  const user = await requireNutritionist();
  const admin = createAdminClient();
  const { data: conn } = await admin.from("google_connections").select("refresh_token_enc").eq("user_id", user.id).maybeSingle();
  if (conn) {
    const cfg = googleConfig();
    if (cfg.tokenKey) {
      try {
        const token = await decryptSecret(conn.refresh_token_enc, cfg.tokenKey);
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" });
      } catch {
        /* si no se puede revocar, se borra igualmente la conexión local */
      }
    }
    await admin.from("google_connections").delete().eq("user_id", user.id);
  }
  revalidatePath("/configuracion");
  return { ok: true, message: "Google Calendar desconectado." };
}

export async function setGoogleInvitePatients(invite: boolean): Promise<ActionState> {
  const user = await requireNutritionist();
  const admin = createAdminClient();
  const { error } = await admin.from("google_connections").update({ invite_patients: invite }).eq("user_id", user.id);
  if (error) return { ok: false, message: "No se pudo guardar." };
  revalidatePath("/configuracion");
  return { ok: true, message: invite ? "Se enviará la invitación de Google a los pacientes con consentimiento." : "No se invitará a los pacientes desde Google." };
}
