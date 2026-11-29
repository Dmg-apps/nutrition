"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updatePortalSettings } from "@/app/actions/patients";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";

const OPTIONS = [
  { value: "desactivado", label: "Desactivado (solo tú registras)" },
  { value: "mensual", label: "Una vez al mes" },
  { value: "quincenal", label: "Cada 15 días" },
  { value: "semanal", label: "Una vez por semana" },
  { value: "libre", label: "Sin límite" },
];

export function PortalSettings({ patientId, selfMeasurement, showProgress }: { patientId: string; selfMeasurement: string; showProgress: boolean }) {
  const [mode, setMode] = useState(selfMeasurement);
  const [progress, setProgress] = useState(showProgress);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-4">
      <Field label="Registro de mediciones por el paciente" htmlFor="ps_mode" hint="Limitarlo evita que el paciente se pese a diario.">
        <Select id="ps_mode" value={mode} onChange={(e) => setMode(e.target.value)}>
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex items-start gap-3">
        <Switch id="ps_progress" checked={progress} onCheckedChange={setProgress} />
        <label htmlFor="ps_progress" className="text-[13px] leading-snug text-ink-soft">
          Mostrar al paciente sus gráficos y su historial de mediciones
          <span className="block text-[11px] text-ink-faint">Desactívalo si ver su evolución no le conviene (p. ej. antecedentes de TCA).</span>
        </label>
      </div>
      <div>
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const fd = new FormData();
              fd.set("self_measurement", mode);
              fd.set("portal_show_progress", String(progress));
              const r = await updatePortalSettings(patientId, fd);
              (r.ok ? toast.success : toast.error)(r.message);
            })
          }
        >
          {pending ? "Guardando…" : "Guardar ajustes"}
        </Button>
      </div>
    </div>
  );
}
