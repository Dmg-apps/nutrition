import type { Metadata } from "next";
import { ModulePending } from "@/components/layout/module-pending";

export const metadata: Metadata = { title: "Recetario" };

export default function Page() {
  return (
    <ModulePending
      title="Recetario"
      phase="Fase 5"
      features={[
        "Recetas privadas con foto opcional",
        "Ingredientes con gramajes",
        "Valores nutricionales calculados desde base de alimentos",
        "Etiquetas y categorías",
        "Duplicar, buscar por ingrediente y filtrar",
        "Disponible para el generador de dietas",
      ]}
    />
  );
}
