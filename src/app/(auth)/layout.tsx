import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-[1fr_minmax(520px,46%)]">
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-[340px] flex-1 flex-col justify-center py-12">{children}</div>
        <p className="text-[11px] text-ink-faint">
          Datos alojados en la Unión Europea · Cifrado en tránsito y en reposo ·{" "}
          <a href="/privacidad" className="hover:text-ink">
            Privacidad
          </a>{" "}
          ·{" "}
          <a href="/terminos" className="hover:text-ink">
            Condiciones
          </a>
        </p>
      </section>
      <aside className="relative hidden overflow-hidden border-l border-sand-200 bg-sand-50 lg:block" aria-hidden>
        {/* Retícula fina de fondo */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#e6e6e9_1px,transparent_1px),linear-gradient(to_bottom,#e6e6e9_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
        <div className="relative flex h-full flex-col justify-center px-14">
          <div className="max-w-md rounded-xl border border-sand-200 bg-white p-5 shadow-[var(--shadow-pop)]">
            <div className="flex items-center justify-between">
              <p className="text-xs text-ink-muted">Requerimientos estimados</p>
              <span className="rounded bg-sage-50 px-1.5 py-0.5 text-[10px] font-medium text-sage-700 ring-1 ring-inset ring-sage-200">
                Mifflin-St Jeor
              </span>
            </div>
            <p className="tabular mt-3 text-3xl font-semibold tracking-tight">
              2.180 <span className="text-base font-normal text-ink-muted">kcal/día</span>
            </p>
            <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-sand-100">
              <span className="bg-sage-700" style={{ width: "24%" }} />
              <span className="ml-0.5 bg-sage-400" style={{ width: "46%" }} />
              <span className="ml-0.5 bg-sage-200" style={{ width: "30%" }} />
            </div>
            <div className="tabular mt-3 grid grid-cols-3 text-[11px] text-ink-muted">
              <span>Proteínas 131 g</span>
              <span>Hidratos 251 g</span>
              <span>Grasas 73 g</span>
            </div>
          </div>
          <h2 className="mt-10 max-w-md text-2xl font-semibold leading-tight tracking-[-0.02em] text-ink">
            Precisión clínica en cada plan. Tu criterio, siempre al mando.
          </h2>
          <p className="mt-3 max-w-md text-[13px] leading-relaxed text-ink-muted">
            Fichas clínicas, evolución y cálculos nutricionales con fórmulas validadas. La inteligencia artificial te
            asiste; nunca decide por ti.
          </p>
        </div>
      </aside>
    </main>
  );
}
