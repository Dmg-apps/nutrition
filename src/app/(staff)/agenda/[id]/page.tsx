import { ArrowUpRight, BellRing } from "lucide-react";
import { capitalizeFirst } from "@/lib/utils";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveAppointment } from "@/app/actions/agenda";
import { AppointmentForm } from "@/components/agenda/appointment-form";
import { AppointmentStatusActions } from "@/components/agenda/appointment-status-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, PageHeader } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { KIND_OPTIONS, STATUS_OPTIONS } from "@/lib/agenda/constants";
import { activePatientOptions } from "@/lib/agenda/queries";
import { DEFAULT_TZ, formatLongDate, zonedParts } from "@/lib/agenda/time";
import { labelOf } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cita" };

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireNutritionist();
  const supabase = await createClient();
  const [{ data: a }, { data: clinic }, patients] = await Promise.all([
    supabase
      .from("appointments")
      .select("*, patient:patients(id, first_name, last_name, email, archived_at)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("clinics").select("timezone").eq("id", user.clinicId).single(),
    activePatientOptions(),
  ]);
  if (!a) notFound();
  const tz = clinic?.timezone ?? DEFAULT_TZ;
  const local = zonedParts(a.starts_at, tz);
  const patient = a.patient as { id: string; first_name: string; last_name: string; email: string | null; archived_at: string | null } | null;
  const { data: consent } = await supabase
    .from("consents")
    .select("granted")
    .eq("patient_id", a.patient_id)
    .eq("consent_type", "comunicaciones")
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const patientOptions =
    patient && !patients.some((p) => p.id === patient.id)
      ? [...patients, { id: patient.id, name: `${patient.last_name}, ${patient.first_name} (archivado)` }]
      : patients;

  return (
    <>
      <PageHeader
        title={`${labelOf(KIND_OPTIONS, a.kind)} · ${patient ? `${patient.first_name} ${patient.last_name}` : ""}`}
        description={
          <span>
            {capitalizeFirst(formatLongDate(a.starts_at, tz))} · {local.time} · {a.duration_min} min{" "}
            <Badge tone={a.status === "confirmada" ? "sage" : a.status === "pendiente" ? "warning" : "neutral"} className="ml-1">
              {labelOf(STATUS_OPTIONS, a.status)}
            </Badge>
          </span>
        }
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <AppointmentStatusActions id={a.id} status={a.status} />
        {patient && (
          <Link href={`/pacientes/${patient.id}`} className="inline-flex items-center gap-1 text-[13px] font-medium text-ink hover:underline">
            Abrir ficha del paciente <ArrowUpRight className="size-3.5" />
          </Link>
        )}
      </div>
      {a.meet_url && a.status !== "cancelada" && (
        <Alert tone="info" className="mb-6">
          Videollamada de Google Meet:{" "}
          <a href={a.meet_url} target="_blank" rel="noopener noreferrer" className="font-medium underline">
            {a.meet_url}
          </a>
        </Alert>
      )}
      {a.patient_response === "no_puede" && a.status !== "cancelada" && (
        <Alert tone="danger" className="mb-6" title="El paciente no puede asistir">
          Avisó el {formatLongDate(a.patient_responded_at ?? a.updated_at, tz)}
          {a.patient_message ? `: «${a.patient_message}».` : "."} Cambia la fecha (tendrá que volver a confirmarla) o cancela la cita.
        </Alert>
      )}
      {a.patient_response === "confirmada" && a.status === "confirmada" && (
        <p className="mb-6 text-xs text-sage-700">Confirmada por el paciente desde su portal el {formatLongDate(a.patient_responded_at ?? a.updated_at, tz)}.</p>
      )}
      {a.status === "cancelada" && a.cancelled_reason && (
        <Alert tone="warning" className="mb-6">
          Motivo de cancelación: {a.cancelled_reason}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader>
            <CardTitle>Editar cita</CardTitle>
          </CardHeader>
          <CardContent>
            <AppointmentForm
              action={saveAppointment.bind(null, a.id)}
              patients={patientOptions}
              cancelHref={`/agenda?fecha=${local.date}`}
              submitLabel="Guardar cambios"
              initial={{
                patient_id: a.patient_id,
                date: local.date,
                time: local.time,
                duration_min: a.duration_min,
                kind: a.kind,
                mode: a.mode,
                status: a.status,
                location: a.location,
                notes: a.notes,
              }}
            />
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="size-3.5 text-ink-muted" /> Recordatorio
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-[13px] text-ink-soft">
            {a.reminder_sent_at ? (
              <p>
                Enviado por {a.reminder_channel === "whatsapp" ? "WhatsApp" : "correo"} el {new Date(a.reminder_sent_at).toLocaleString("es-ES", { timeZone: tz })}.
              </p>
            ) : !patient?.email ? (
              <p>No se enviará: el paciente no tiene correo electrónico en su ficha.</p>
            ) : consent?.granted !== true ? (
              <p>
                No se enviará: falta el consentimiento de <strong>comunicaciones</strong>. Regístralo en la pestaña «Privacidad y acceso» de su ficha.
              </p>
            ) : (
              <p>Se enviará automáticamente por correo a {patient.email} unas 24 horas antes de la cita.</p>
            )}
            <p className="text-[11px] text-ink-faint">
              Google Calendar: {a.google_event_id ? "sincronizada" : "no sincronizada (conéctalo en Configuración)"}.
            </p>
            <p className="text-[11px] text-ink-faint">WhatsApp: preparado, pendiente de credenciales de WhatsApp Business.</p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
