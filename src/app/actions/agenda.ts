"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireNutritionist } from "@/lib/auth";
import { KIND_OPTIONS, MODE_OPTIONS, STATUS_OPTIONS } from "@/lib/agenda/constants";
import { DEFAULT_TZ, zonedParts, zonedToUtc } from "@/lib/agenda/time";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsFrom, optionalText, type ActionState } from "@/lib/validation";

const uuid = z.uuid();
const values = <T extends readonly { value: string }[]>(opts: T) =>
  opts.map((o) => o.value) as unknown as [T[number]["value"], ...T[number]["value"][]];

const appointmentSchema = z.object({
  patient_id: z.uuid("Selecciona un paciente"),
  date: z.iso.date("Fecha no válida"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida"),
  duration_min: z.coerce.number().int().min(5, "Mínimo 5 min").max(480, "Máximo 8 h"),
  kind: z.enum(values(KIND_OPTIONS)),
  mode: z.enum(values(MODE_OPTIONS)),
  status: z.enum(values(STATUS_OPTIONS)).default("pendiente"),
  location: optionalText(300),
  notes: optionalText(5000),
});

async function clinicTimezone(): Promise<string> {
  const user = await requireNutritionist();
  const supabase = await createClient();
  const { data } = await supabase.from("clinics").select("timezone").eq("id", user.clinicId).single();
  return data?.timezone ?? DEFAULT_TZ;
}

function revalidateAgenda(patientId?: string) {
  revalidatePath("/agenda");
  revalidatePath("/dashboard");
  if (patientId) revalidatePath(`/pacientes/${patientId}`);
}

export async function saveAppointment(appointmentId: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireNutritionist();
  if (appointmentId && !uuid.safeParse(appointmentId).success) return { ok: false, message: "Cita no válida" };
  const parsed = appointmentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: "Revisa los campos marcados.", fieldErrors: fieldErrorsFrom(parsed.error) };
  const { date, time, ...rest } = parsed.data;
  const tz = await clinicTimezone();
  const startsAt = zonedToUtc(date, time, tz);

  const supabase = await createClient();
  const row = { ...rest, starts_at: startsAt.toISOString() };
  const result = appointmentId
    ? await supabase.from("appointments").update(row).eq("id", appointmentId).select("id").single()
    : await supabase
        .from("appointments")
        .insert({ ...row, clinic_id: "00000000-0000-0000-0000-000000000000", ends_at: row.starts_at })
        .select("id")
        .single();
  if (result.error) {
    if (result.error.code === "23P01") {
      return { ok: false, message: "Ya hay otra cita en ese horario.", fieldErrors: { time: ["Se solapa con otra cita"] } };
    }
    return { ok: false, message: "No se pudo guardar la cita." };
  }
  revalidateAgenda(rest.patient_id);
  redirect(`/agenda?vista=semana&fecha=${zonedParts(startsAt, tz).date}&guardada=1`);
}

export async function setAppointmentStatus(appointmentId: string, status: string, reason?: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(appointmentId).success) return { ok: false, message: "Cita no válida" };
  const parsed = z.enum(values(STATUS_OPTIONS)).safeParse(status);
  if (!parsed.success) return { ok: false, message: "Estado no válido" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .update({ status: parsed.data, cancelled_reason: parsed.data === "cancelada" ? (reason?.slice(0, 500) ?? null) : null })
    .eq("id", appointmentId)
    .select("patient_id")
    .single();
  if (error) {
    return {
      ok: false,
      message: error.code === "23P01" ? "No se puede reactivar: el hueco ya está ocupado por otra cita." : "No se pudo actualizar la cita.",
    };
  }
  revalidateAgenda(data.patient_id);
  revalidatePath(`/agenda/${appointmentId}`);
  const label = STATUS_OPTIONS.find((s) => s.value === parsed.data)?.label.toLowerCase();
  return { ok: true, message: `Cita ${label}.` };
}

export async function deleteAppointment(appointmentId: string): Promise<ActionState> {
  await requireNutritionist();
  if (!uuid.safeParse(appointmentId).success) return { ok: false, message: "Cita no válida" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("appointments").delete().eq("id", appointmentId).select("patient_id").single();
  if (error) return { ok: false, message: "No se pudo eliminar la cita." };
  revalidateAgenda(data.patient_id);
  redirect("/agenda?eliminada=1");
}
