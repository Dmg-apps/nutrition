import type { Metadata } from "next";
import { ModulePending } from "@/components/layout/module-pending";

export const metadata: Metadata = { title: "Analíticas" };

export default function Page() {
  return (
    <ModulePending
      title="Analíticas"
      phase="Fase 7"
      features={[
        "Subida privada de PDF e imágenes",
        "Extracción de biomarcadores, valores, unidades y rangos",
        "Conversión de unidades entre laboratorios",
        "Separación entre dato extraído, interpretación y recomendación",
        "Confirmación o corrección manual obligatoria",
        "Histórico por biomarcador",
      ]}
      requires={[
        "Almacenamiento privado de Supabase (incluido en el plan gratuito)",
        "API de IA: gratuita solo con datos ficticios; de pago con región UE para pacientes reales",
      ]}
    />
  );
}
