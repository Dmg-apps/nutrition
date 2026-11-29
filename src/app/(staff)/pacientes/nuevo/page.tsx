import type { Metadata } from "next";
import { createPatient } from "@/app/actions/patients";
import { PatientForm } from "@/components/patients/patient-form";
import { PageHeader } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Nuevo paciente" };

export default function NewPatientPage() {
  return (
    <>
      <PageHeader title="Nuevo paciente" description="Los campos marcados con * son obligatorios. Las secciones clínicas se adaptan al sexo y la edad." />
      <PatientForm action={createPatient} cancelHref="/pacientes" submitLabel="Crear paciente" />
    </>
  );
}
