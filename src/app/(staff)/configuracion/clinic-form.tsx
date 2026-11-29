"use client";

import { useFormAction } from "@/hooks/use-form-action";
import { useEffect } from "react";
import { toast } from "sonner";
import { updateClinic } from "@/app/actions/clinic";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import type { Database } from "@/lib/supabase/database.types";

type Clinic = Database["public"]["Tables"]["clinics"]["Row"];

export function ClinicForm({ clinic }: { clinic: Clinic }) {
  const [state, action, pending] = useFormAction(updateClinic);
  const e = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.message) (state.ok ? toast.success : toast.error)(state.message);
  }, [state]);
  return (
    <form onSubmit={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Nombre de la consulta *" htmlFor="c_name" error={e.name}>
        <Input id="c_name" name="name" defaultValue={clinic.name} />
      </Field>
      <Field label="Nombre profesional" htmlFor="c_pname" error={e.professional_name} hint="Aparecerá en los PDF">
        <Input id="c_pname" name="professional_name" defaultValue={clinic.professional_name ?? ""} />
      </Field>
      <Field label="Nº de colegiado" htmlFor="c_pid" error={e.professional_id}>
        <Input id="c_pid" name="professional_id" defaultValue={clinic.professional_id ?? ""} />
      </Field>
      <Field label="NIF" htmlFor="c_tax" error={e.tax_id} hint="Necesario para facturación">
        <Input id="c_tax" name="tax_id" defaultValue={clinic.tax_id ?? ""} />
      </Field>
      <Field label="Dirección" htmlFor="c_addr" error={e.address} className="sm:col-span-2">
        <Input id="c_addr" name="address" defaultValue={clinic.address ?? ""} />
      </Field>
      <Field label="Teléfono" htmlFor="c_phone" error={e.phone}>
        <Input id="c_phone" name="phone" type="tel" defaultValue={clinic.phone ?? ""} />
      </Field>
      <Field label="Correo de contacto" htmlFor="c_email" error={e.email}>
        <Input id="c_email" name="email" type="email" defaultValue={clinic.email ?? ""} />
      </Field>
      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}
