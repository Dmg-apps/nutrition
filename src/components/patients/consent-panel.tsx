"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { recordConsent } from "@/app/actions/patients";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CONSENT_TYPES } from "@/lib/patients/constants";
import { formatDate } from "@/lib/utils";

export interface ConsentRow {
  consent_type: string;
  granted: boolean;
  version: string;
  recorded_at: string;
  notes?: string | null;
}

export function ConsentPanel({ patientId, latest }: { patientId: string; latest: Record<string, ConsentRow | undefined> }) {
  const [pending, start] = useTransition();
  function record(type: string, granted: boolean) {
    const fd = new FormData();
    fd.set("consent_type", type);
    fd.set("granted", String(granted));
    start(async () => {
      const r = await recordConsent(patientId, fd);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  }
  return (
    <ul className="divide-y divide-sand-200">
      {CONSENT_TYPES.map((c) => {
        const row = latest[c.value];
        return (
          <li key={c.value} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
            <div className="flex-1">
              <p className="font-medium">{c.label}</p>
              <p className="text-sm text-ink-muted">{c.description}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {row
                  ? `${row.granted ? "Otorgado" : "Revocado"} el ${formatDate(row.recorded_at)} · versión ${row.version} · ${row.notes?.includes("paciente") ? "por el paciente desde su portal" : "registrado en consulta"}`
                  : "Sin registrar"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {row ? <Badge tone={row.granted ? "sage" : "danger"}>{row.granted ? "Otorgado" : "Revocado"}</Badge> : <Badge tone="warning">Pendiente</Badge>}
              {row?.granted ? (
                <Button size="sm" variant="outline" disabled={pending} onClick={() => record(c.value, false)}>
                  Registrar revocación
                </Button>
              ) : (
                <Button size="sm" variant="secondary" disabled={pending} onClick={() => record(c.value, true)}>
                  Registrar consentimiento
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
