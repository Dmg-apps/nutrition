import { ArrowUpRight, CalendarDays, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MonthlyBars } from "@/components/charts/bar-chart";
import { AttentionList, type AttentionItem } from "@/components/dashboard/attention-list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, StatStrip } from "@/components/ui/misc";
import { requireNutritionist } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, initials, capitalizeFirst } from "@/lib/utils";
import { STATUS_OPTIONS } from "@/lib/agenda/constants";
import { addDays, DEFAULT_TZ, formatLongDate, todayIn, zonedParts, zonedToUtc } from "@/lib/agenda/time";
import { labelOf } from "@/lib/patients/constants";
import { approvedPlansWithIssues, describeSafetyIssues } from "@/lib/diet/patient-constraints";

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

  const { data: clinic } = await supabase.from("clinics").select("timezone").eq("id", user.clinicId).single();
  const tz = clinic?.timezone ?? DEFAULT_TZ;
  const todayLocal = todayIn(tz);
  const [{ data: patients }, { data: recentMeasurements }, { data: upcoming }] = await Promise.all([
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
    supabase
      .from("appointments")
      .select("id, starts_at, status, patient:patients(first_name, last_name)")
      .neq("status", "cancelada")
      .gte("starts_at", zonedToUtc(todayLocal, "00:00", tz).toISOString())
      .lt("starts_at", zonedToUtc(addDays(todayLocal, 14), "00:00", tz).toISOString())
      .order("starts_at")
      .limit(50),
  ]);
  // Lo que los pacientes han hecho desde su portal y aún no se ha revisado
  const [{ data: prefRows }, { data: consentRows }, { data: selfMeasures }, { data: apptResponses }] = await Promise.all([
    supabase.from("patient_preferences").select("patient_id, updated_at, reviewed_at, patient:patients(first_name, last_name)"),
    supabase
      .from("consents")
      .select("id, patient_id, consent_type, granted, recorded_at, notes, acknowledged_at, patient:patients(first_name, last_name)")
      .is("acknowledged_at", null)
      .eq("granted", false)
      .ilike("notes", "%paciente%")
      .order("recorded_at", { ascending: false })
      .limit(30),
    supabase
      .from("measurements")
      .select("id, patient_id, measured_at, weight_kg, patient:patients(first_name, last_name)")
      .eq("source", "patient")
      .is("reviewed_at", null)
      .order("measured_at", { ascending: false })
      .limit(30),
    supabase
      .from("appointments")
      .select("id, starts_at, patient_response, patient_responded_at, patient_message, patient:patients(first_name, last_name)")
      .not("patient_response", "is", null)
      .is("response_reviewed_at", null)
      .neq("status", "cancelada")
      .gte("starts_at", new Date(now.getTime() - 86_400_000).toISOString())
      .order("patient_responded_at", { ascending: false })
      .limit(30),
  ]);
  type Who = { first_name: string; last_name: string } | null;
  const name = (w: Who) => (w ? `${w.first_name} ${w.last_name}` : "Paciente");
  const attention: AttentionItem[] = [];
  for (const r of prefRows ?? []) {
    if (!r.reviewed_at || r.reviewed_at < r.updated_at) {
      attention.push({ key: `p-${r.patient_id}`, kind: "preferences", id: r.patient_id, href: `/pacientes/${r.patient_id}`, who: name(r.patient as unknown as Who), what: "Ha pedido cambios en sus alergias o gustos", when: r.updated_at, tone: "warning" });
    }
  }
  for (const c of consentRows ?? []) {
    attention.push({
      key: `c-${c.id}`,
      kind: "consent",
      id: c.id,
      href: `/pacientes/${c.patient_id}?tab=privacidad`,
      who: name(c.patient as unknown as Who),
      what: c.consent_type === "tratamiento_datos" ? "Ha retirado el consentimiento de tratamiento de datos" : "Ha retirado el consentimiento de comunicaciones",
      when: c.recorded_at,
      tone: "danger",
    });
  }
  for (const m of selfMeasures ?? []) {
    attention.push({
      key: `m-${m.id}`,
      kind: "measurement",
      id: m.id,
      href: `/pacientes/${m.patient_id}?tab=antropometria&origen=paciente`,
      who: name(m.patient as unknown as Who),
      what: `Ha registrado una medición${m.weight_kg != null ? ` (${String(m.weight_kg).replace(".", ",")} kg)` : ""}`,
      when: m.measured_at,
      tone: "info",
    });
  }
  for (const a of apptResponses ?? []) {
    const when = formatLongDate(a.starts_at, tz);
    const time = zonedParts(a.starts_at, tz).time;
    attention.push({
      key: `a-${a.id}`,
      kind: "appointment",
      id: a.id,
      href: `/agenda/${a.id}`,
      who: name(a.patient as unknown as Who),
      what:
        a.patient_response === "no_puede"
          ? `No puede asistir a la cita del ${when} a las ${time}${a.patient_message ? `: «${a.patient_message}»` : ""}`
          : `Ha confirmado la cita del ${when} a las ${time}`,
      when: a.patient_responded_at ?? a.starts_at,
      tone: a.patient_response === "no_puede" ? "danger" : "info",
    });
  }
  // Seguridad y gustos: planes aprobados con alimentos que ya no son aptos o no le gustan. No se pueden
  // «marcar como revisados»: desaparecen solo cuando el plan deja de contener esos alimentos.
  for (const u of await approvedPlansWithIssues(supabase)) {
    attention.push({
      key: `s-${u.planId}`,
      kind: "plan_safety",
      id: u.planId,
      href: `/dietas/${u.planId}`,
      who: u.who,
      what: u.issues.some((i) => !i.taste)
        ? `Su plan aprobado contiene alimentos no aptos: ${describeSafetyIssues(u.issues)}. Ábrelo y pulsa «Crear versión corregida».`
        : `Su plan incluye alimentos que no le gustan: ${describeSafetyIssues(u.issues)}. Ábrelo y pulsa «Crear versión corregida».`,
      when: u.approvedAt,
      tone: u.issues.some((i) => !i.taste) ? "danger" : "warning",
    });
  }
  const rank = { danger: 0, warning: 1, info: 2 } as const;
  attention.sort((a, b) => rank[a.tone] - rank[b.tone] || b.when.localeCompare(a.when));

  const appts = (upcoming ?? []).map((a) => ({ ...a, local: zonedParts(a.starts_at, tz), patient: a.patient as unknown as { first_name: string; last_name: string } | null }));
  const todayCount = appts.filter((a) => a.local.date === todayLocal).length;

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
        description={capitalizeFirst(new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(now))}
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
          { label: "Consultas hoy", value: todayCount, hint: todayCount ? `Próxima a las ${appts.find((a) => a.local.date === todayLocal && new Date(a.starts_at) > now)?.local.time ?? "—"}` : "Sin citas hoy" },
        ]}
      />

      <AttentionList items={attention} />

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
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Próximas citas</CardTitle>
              <CardDescription>Próximos 14 días</CardDescription>
            </div>
            <Link href="/agenda" className="text-xs font-medium text-ink-muted hover:text-ink">
              Ver agenda
            </Link>
          </CardHeader>
          {appts.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Sin citas próximas" action={<Button variant="outline" size="sm" asChild><Link href="/agenda/nueva">Nueva cita</Link></Button>} />
          ) : (
            <ul className="divide-y divide-sand-200 text-[13px]">
              {appts.slice(0, 6).map((a) => (
                <li key={a.id}>
                  <Link href={`/agenda/${a.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-sand-50">
                    <span className="tabular w-24 shrink-0 text-xs text-ink-muted">
                      {a.local.date === todayLocal ? "Hoy" : formatLongDate(a.starts_at, tz).split(",")[0]} {a.local.time}
                    </span>
                    <span className="flex-1 truncate font-medium">
                      {a.patient ? `${a.patient.first_name} ${a.patient.last_name}` : "—"}
                    </span>
                    <span className="text-[11px] text-ink-faint">{labelOf(STATUS_OPTIONS, a.status)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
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

