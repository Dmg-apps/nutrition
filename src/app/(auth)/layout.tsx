import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Logo className="mb-10" />
          {children}
        </div>
      </section>
      <aside className="relative hidden overflow-hidden bg-sage-800 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#567257_0%,transparent_55%),radial-gradient(circle_at_80%_90%,#455b46_0%,transparent_50%)]" />
        <div className="relative flex h-full flex-col justify-end p-12 text-sage-50">
          <p className="max-w-md text-2xl font-medium leading-snug">
            Tu consulta de nutrición, organizada en un solo lugar.
          </p>
          <p className="mt-3 max-w-md text-sage-200">
            Fichas clínicas, evolución, cálculos nutricionales y planes personalizados, con la IA como apoyo y tu
            criterio profesional siempre al mando.
          </p>
        </div>
      </aside>
    </main>
  );
}
