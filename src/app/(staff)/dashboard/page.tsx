import { ArrowUpRight, CalendarDays, Receipt, Sparkles, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MonthlyBars } from "@/components/charts/bar-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, StatStrip } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, initials } from "@/lib/utils";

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
  const hour = now.getHours();
  const greeting = hour < 13 ? "Buenos días" : hour < 21 ? "Buenas tardes" : "Buenas noches";

  return (
    <>
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description={new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(now)}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/pacientes">
                <Users /> Ver pacientes
              </Link>
            </Button>
            <Button asChild>
              <Link href="/pacientes/nuevo">
                <UserPlus /> Nuevo paciente
              </Link>
            </Button>
          </>
        }
      />

      <StatStrip
        className="mb-6"
        items={[
          { label: "Pacientes activos", value: list.length },
          { label: "Nuevos este mes", value: newThisMonth },
          { label: "Necesitan seguimiento", value: needFollowUp.length, hint: `Sin medición en ${FOLLOW_UP_DAYS} días` },
          { label: "Consultas hoy", value: "—", hint: "Disponible con la Agenda", muted: true },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Pacientes que necesitan seguimiento</CardTitle>
              <CardDescription>Sin mediciones en los últimos {FOLLOW_UP_DAYS} días</CardDescription>
            </div>
          </CardHeader>
          {needFollowUp.length === 0 ? (
            <EmptyState icon={Users} title="Todo al día" description="Todos tus pacientes tienen mediciones recientes." />
          ) : (
            <ul className="divide-y divide-sand-200">
              {needFollowUp.slice(0, 7).map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/pacientes/${p.id}?tab=antropometria`}
                    className="flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors hover:bg-sand-50"
                  >
                    <span className="flex size-6 items-center justify-center rounded-full bg-sand-100 text-[10px] font-semibold text-ink-soft">
                      {initials(p.first_name, p.last_name)}
                    </span>
                    <span className="flex-1 truncate font-medium">
                      {p.first_name} {p.last_name}
                    </span>
                    <span className="tabular text-xs text-ink-muted">
                      {p.last ? `Última medición ${formatDate(p.last)}` : "Sin mediciones"}
                    </span>
                    <ArrowUpRight className="size-3.5 text-ink-faint" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Próximamente en tu panel</CardTitle>
            <CardDescription>Se activarán con sus módulos</CardDescription>
          </CardHeader>
          <ul className="divide-y divide-sand-200 text-[13px]">
            {[
              [CalendarDays, "Próximas citas", "Agenda"],
              [Receipt, "Ingresos del mes y pagos pendientes", "Facturación"],
              [Sparkles, "Planes pendientes de aprobar", "Generador de dietas"],
            ].map(([Icon, label, module]) => {
              const I = Icon as typeof Users;
              return (
                <li key={label as string} className="flex items-center gap-3 px-4 py-3 text-ink-muted">
                  <I className="size-4 text-ink-faint" aria-hidden />
                  <span className="flex-1">{label as string}</span>
                  <span className="text-[11px] text-ink-faint">{module as string}</span>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Nuevos pacientes</CardTitle>
            <CardDescription>Últimos 6 meses</CardDescription>
          </CardHeader>
          <CardContent>
            <MonthlyBars data={newByMonth} label="Nuevos pacientes" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Mediciones registradas</CardTitle>
            <CardDescription>Actividad de los últimos 6 meses</CardDescription>
          </CardHeader>
          <CardContent>
            <MonthlyBars data={measByMonth} label="Mediciones" />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

