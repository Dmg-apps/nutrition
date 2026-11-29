import type { Metadata } from "next";
import { ModulePending } from "@/components/layout/module-pending";

export const metadata: Metadata = { title: "Informes" };

export default function Page() {
  return (
    <ModulePending
      title="Informes"
      phase="Fase 10"
      features={[
        "PDF del plan nutricional y menú semanal",
        "Lista de la compra agrupada",
        "Recomendaciones",
        "Resumen de evolución",
        "Logo y datos profesionales",
        "Descarga e impresión",
      ]}
    />
  );
}
