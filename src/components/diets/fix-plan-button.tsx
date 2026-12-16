"use client";

import { useTransition } from "react";
import { Wand2 } from "lucide-react";
import { toast } from "sonner";
import { fixPlanFoods } from "@/app/actions/diets";
import { Button } from "@/components/ui/button";

/** Sustituye en un clic los alimentos no aptos o que no le gustan al paciente. */
export function FixPlanButton({ planId, approved }: { planId: string; approved: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      className="mt-3"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await fixPlanFoods(planId);
          if (r && !r.ok) toast.error(r.message);
          else if (r?.message) toast.success(r.message);
        })
      }
    >
      <Wand2 /> {pending ? "Corrigiendo…" : approved ? "Crear versión corregida" : "Corregir automáticamente"}
    </Button>
  );
}
