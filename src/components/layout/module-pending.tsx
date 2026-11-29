import { Construction } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";

/**
 * Página honesta para módulos aún no implementados: no simula funciones,
 * explica qué incluirá y en qué fase se construye.
 */
export function ModulePending({
  title,
  phase,
  features,
  requires,
}: {
  title: string;
  phase: string;
  features: string[];
  requires?: string[];
}) {
  return (
    <>
      <PageHeader title={title} description={`Módulo planificado · ${phase}`} />
      <Card>
        <CardContent className="grid gap-6 md:grid-cols-[auto_1fr]">
          <span className="flex size-12 items-center justify-center rounded-full bg-warning-50 text-warning-700">
            <Construction className="size-6" aria-hidden />
          </span>
          <div className="grid gap-4">
            <p className="text-sm text-ink-soft">
              Este módulo todavía no está conectado. No se muestra ninguna función simulada: cuando esté listo,
              aparecerá aquí con datos reales.
            </p>
            <div>
              <p className="text-sm font-semibold">Incluirá</p>
              <ul className="mt-2 grid gap-1 text-sm text-ink-soft sm:grid-cols-2">
                {features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-sage-500" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
            {requires && requires.length > 0 && (
              <div>
                <p className="text-sm font-semibold">Necesitará para activarse</p>
                <ul className="mt-2 grid gap-1 text-sm text-ink-soft">
                  {requires.map((r) => (
                    <li key={r}>· {r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
