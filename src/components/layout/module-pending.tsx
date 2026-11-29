import { Check } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";

/**
 * Página honesta para módulos aún no implementados: no simula funciones,
 * explica qué incluirá, en qué fase se construye y qué falta para activarlo.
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
      <PageHeader
        title={title}
        description={
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex h-5 items-center rounded bg-warning-50 px-1.5 text-[11px] font-medium text-warning-700 ring-1 ring-inset ring-warning-700/20">
              En desarrollo · {phase}
            </span>
            Este módulo todavía no está conectado. No se muestra ninguna función simulada.
          </span>
        }
      />
      <div className="grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-sand-200 bg-sand-200 md:grid-cols-2">
        <section className="bg-white p-5">
          <h2 className="text-[13px] font-semibold">Qué incluirá</h2>
          <ul className="mt-3 grid gap-2 text-[13px] text-ink-soft">
            {features.map((f) => (
              <li key={f} className="flex gap-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-sage-500" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
        </section>
        <section className="bg-white p-5">
          <h2 className="text-[13px] font-semibold">Qué falta para activarlo</h2>
          {requires && requires.length > 0 ? (
            <ul className="mt-3 grid gap-2 text-[13px] text-ink-soft">
              {requires.map((r) => (
                <li key={r} className="flex gap-2">
                  <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-ink-faint" aria-hidden />
                  {r}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[13px] text-ink-muted">Solo desarrollo: no necesita servicios externos.</p>
          )}
        </section>
      </div>
    </>
  );
}
