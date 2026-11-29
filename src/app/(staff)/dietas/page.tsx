import type { Metadata } from "next";
import { ModulePending } from "@/components/layout/module-pending";

export const metadata: Metadata = { title: "Generador de dietas" };

export default function Page() {
  return (
    <ModulePending
      title="Generador de dietas"
      phase="Fase 6"
      features={[
        "Requerimientos calculados por el motor determinista (ya disponible en cada ficha)",
        "Menús diarios o semanales con gramos exactos",
        "Respeto estricto de alergias, aversiones y ventana de ayuno",
        "Uso del recetario propio, de recetas IA o ambos",
        "Edición manual con recálculo automático",
        "Aprobación obligatoria del profesional y versiones del plan",
      ]}
      requires={["Base de datos de alimentos (Fase 4-5)", "API de IA (ver Analíticas)"]}
    />
  );
}
