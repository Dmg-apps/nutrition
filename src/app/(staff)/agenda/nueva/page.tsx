import type { Metadata } from "next";
import Link from "next/link";
import { saveAppointment } from "@/app/actions/agenda";
import { AppointmentForm } from "@/components/agenda/appointment-form";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Users } from "lucide-react";
import { requireNutritionist } from "@/lib/auth";
import { activePatientOptions } from "@/lib/agenda/queries";
import { DEFAULT_TZ, todayIn } from "@/lib/agenda/time";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Nueva cita" };

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ fecha?: string; hora?: string; paciente?: string }> }) {
  const sp = await searchParams;
  const user = await requireNutritionist();
  const supabase = await createClient();
  const { data: clinic } = await supabase.from("clinics").select("timezone").eq("id", user.clinicId).single();
  const patients = await activePatientOptions();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.fecha ?? "") ? sp.fecha! : todayIn(clinic?.timezone ?? DEFAULT_TZ);
  const time = /^\d{2}:\d{2}$/.test(sp.hora ?? "") ? sp.hora! : "10:00";
  const patientId = patients.some((p) => p.id === sp.paciente) ? sp.paciente! : "";

  return (
    <>
      <PageHeader title="Nueva cita" description="Las citas no pueden solaparse. El paciente recibirá un recordatorio 24 h antes si ha aceptado las comunicaciones." />
      {patients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Primero crea un paciente"
          description="Las citas siempre se asocian a la ficha de un paciente."
          action={
            <Button asChild>
              <Link href="/pacientes/nuevo">Nuevo paciente</Link>
            </Button>
          }
        />
      ) : (
        <AppointmentForm
          action={saveAppointment.bind(null, null)}
          patients={patients}
          cancelHref={`/agenda?fecha=${date}`}
          submitLabel="Crear cita"
          initial={{ patient_id: patientId, date, time, duration_min: 45, kind: "seguimiento", mode: "presencial", status: "pendiente", location: null, notes: null }}
        />
      )}
    </>
  );
}
