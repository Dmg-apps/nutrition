import { CalendarPlus, Receipt, Sparkles, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MonthlyBars } from "@/components/charts/bar-chart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const FOLLOW_UP_DAYS = 30;
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default async function DashboardPage() {
  const user = await requireNutritionist();
  const supabase = await createClient();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [{ data: patients }, { data: recentMeasurements }] = await Promise.all([
    supabase
      .from("patients")
      .select("id, first_name, last_name, created_at, measurements(measured_at)")
      .is("archived_at", null)
      .order("measured_at", { referencedTable: "measurements", ascending: false })
      .limit(1, { referencedTable: "measurements" }),
    supabase
      .from("measurements")
      .select("measured_at")
      .gte("measured_at", sixMonthsAgo.toISOString().slice(0, 10)),
  ]);

  const list = patients ?? [];
  const newThisMonth = list.filter((p) => new Date(p.created_at) >= monthStart).length;
  const threshold = new Date(now.getTime() - FOLLOW_UP_DAYS * 86_400_000);
  const needFollowUp = list
    .map((p) => ({ ...p, last: p.measurements?.[0]?.measured_at ?? null }))
    .filter((p) => !p.last || new Date(`${p.last}T00:00:00`) < threshold)
    .sort((a, b) => (a.last ?? "").localeCompare(b.last ?? ""));

  const months = Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));
  const newByMonth = months.map((m) => ({
    month: MONTHS[m.getMonth()],
    value: list.filter((p) => monthKey(new Date(p.created_at)) === monthKey(m)).length,
  }));
  const measByMonth = months.map((m) => ({
    month: MONTHS[m.getMonth()],
    value: (recentMeasurements ?? []).filter((x) => x.measured_at.slice(0, 7) === monthKey(m)).length,
  }));

  const firstName = user.fullName.split(" ")[0];

  return (
    <>
      <PageHeader
        title={`Hola, ${firstName}`}
        description={new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(now)}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <QuickAction href="/pacientes/nuevo" icon={UserPlus} label="Nuevo paciente" />
        <QuickAction href="/agenda" icon={CalendarPlus} label="Programar cita" pending />
        <QuickAction href="/dietas" icon={Sparkles} label="Generar dieta" pending />
        <QuickAction href="/facturacion" icon={Receipt} label="Registrar pago" pending />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Pacientes activos" value={list.length} />
        <Kpi label="Nuevos este mes" value={newThisMonth} />
        <Kpi label="Necesitan seguimiento" value={needFollowUp.length} hint={`Sin medición en ${FOLLOW_UP_DAYS} días`} />
        <Kpi label="Consultas hoy" value="—" hint="Disponible con la Agenda (fase 8)" muted />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Nuevos pacientes</CardTitle>
            <CardDescription>Últimos 6 meses</CardDescription>
          </CardHeader>
          <CardContent>
            <MonthlyBars data={newByMonth} label="Nuevos pacientes" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Actividad: mediciones registradas</CardTitle>
            <CardDescription>Últimos 6 meses</CardDescription>
          </CardHeader>
          <CardContent>
            <MonthlyBars data={measByMonth} label="Mediciones" />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Pacientes que necesitan seguimiento</CardTitle>
            <CardDescription>Sin mediciones en los últimos {FOLLOW_UP_DAYS} días</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {needFollowUp.length === 0 ? (
              <EmptyState icon={Users} title="Todo al día" description="Todos tus pacientes tienen mediciones recientes." />
            ) : (
              <ul className="divide-y divide-sand-200">
                {needFollowUp.slice(0, 8).map((p) => (
                  <li key={p.id}>
                    <Link href={`/pacientes/${p.id}?tab=antropometria`} className="flex items-center justify-between gap-3 py-3 hover:text-sage-800">
                      <span className="font-medium">
                        {p.first_name} {p.last_name}
                      </span>
                      <Badge tone={p.last ? "warning" : "neutral"}>{p.last ? `Última: ${formatDate(p.last)}` : "Sin mediciones"}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Próximas citas</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ink-muted">Se mostrarán aquí cuando la Agenda esté conectada (fase 8).</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ingresos y pagos pendientes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ink-muted">Se mostrarán aquí cuando Facturación esté conectada (fase 9).</CardContent>
        </Card>
      </div>
    </>
  );
}

function Kpi({ label, value, hint, muted }: { label: string; value: React.ReactNode; hint?: string; muted?: boolean }) {
  return (
    <Card>
      <CardContent>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
        <p className={`mt-2 text-3xl font-semibold tabular-nums ${muted ? "text-ink-muted" : "text-ink"}`}>{value}</p>
        {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function QuickAction({ href, icon: Icon, label, pending }: { href: string; icon: typeof Users; label: string; pending?: boolean }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-[var(--radius-card)] border border-sand-200 bg-white px-4 py-3 text-sm font-medium shadow-[var(--shadow-card)] transition-colors hover:border-sage-300 hover:bg-sage-50"
    >
      <span className="flex size-9 items-center justify-center rounded-lg bg-sage-100 text-sage-800">
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span>
        {label}
        {pending && <span className="block text-xs font-normal text-ink-muted">Próximamente</span>}
      </span>
    </Link>
  );
}
