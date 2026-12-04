"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/lib/validation";

const itemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("measurement"), id: z.uuid() }),
  z.object({ kind: z.literal("consent"), id: z.uuid() }),
  z.object({ kind: z.literal("preferences"), id: z.uuid() }),
  z.object({ kind: z.literal("appointment"), id: z.uuid() }),
]);

/** Marca como revisados uno o varios avisos de «Requiere tu atención». */
export async function markAttentionReviewed(items: unknown): Promise<ActionState> {
  await requireNutritionist();
  const parsed = z.array(itemSchema).max(100).safeParse(items);
  if (!parsed.success) return { ok: false, message: "Elementos no válidos." };
  const supabase = await createClient();
  const now = new Date().toISOString();
  const ids = (k: string) => parsed.data.filter((i) => i.kind === k).map((i) => i.id);
  const measurements = ids("measurement");
  const consents = ids("consent");
  const prefs = ids("preferences");
  const appointments = ids("appointment");
  const results = await Promise.all([
    measurements.length ? supabase.from("measurements").update({ reviewed_at: now }).in("id", measurements) : null,
    consents.length ? supabase.from("consents").update({ acknowledged_at: now }).in("id", consents) : null,
    prefs.length ? supabase.from("patient_preferences").update({ reviewed_at: now }).in("patient_id", prefs) : null,
    appointments.length ? supabase.from("appointments").update({ response_reviewed_at: now }).in("id", appointments) : null,
  ]);
  if (results.some((r) => r?.error)) return { ok: false, message: "No se pudo marcar como revisado." };
  revalidatePath("/dashboard");
  return { ok: true, message: parsed.data.length === 1 ? "Marcado como revisado." : `${parsed.data.length} avisos marcados como revisados.` };
}
