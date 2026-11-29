import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { updatePatient } from "@/app/actions/patients";
import { PatientForm } from "@/components/patients/patient-form";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar ficha" };

export default async function EditPatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: patient } = await supabase.from("patients").select("*").eq("id", id).maybeSingle();
  if (!patient) notFound();

  return (
    <>
      <PageHeader title={`Editar ficha · ${patient.first_name} ${patient.last_name}`} />
      <Card>
        <CardContent>
          <PatientForm
            action={updatePatient.bind(null, patient.id)}
            patient={patient}
            cancelHref={`/pacientes/${patient.id}`}
            submitLabel="Guardar cambios"
          />
        </CardContent>
      </Card>
    </>
  );
}
