"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updatePlanMeta } from "@/app/actions/diets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";

export function PlanMetaForm({ planId, title, startDate }: { planId: string; title: string; startDate: string }) {
  const [t, setT] = useState(title);
  const [d, setD] = useState(startDate);
  const [pending, start] = useTransition();
  const changed = t !== title || d !== startDate;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input value={t} onChange={(e) => setT(e.target.value)} className="w-64" aria-label="Título del plan" />
      <Input type="date" value={d} onChange={(e) => setD(e.target.value)} className="w-40" aria-label="Fecha de inicio" />
      <Button
        size="sm"
        variant="outline"
        disabled={!changed || pending}
        onClick={() =>
          start(async () => {
            const r = await updatePlanMeta(planId, t, d);
            (r.ok ? toast.success : toast.error)(r.message);
          })
        }
      >
        Guardar
      </Button>
    </div>
  );
}
