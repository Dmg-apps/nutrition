import type { Metadata } from "next";
import { AppointmentResponse } from "@/components/portal/appointment-response";
import { MetricChart } from "@/components/charts/metric-chart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/misc";
import { requirePatient } from "@/lib/auth";
import { GOAL_OPTIONS, labelOf } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatNumber, isoDaysAgo, capitalizeFirst } from "@/lib/utils";
import { OwnMeasurementForm } from "./own-measurement-form";

export const metadata: Metadata = { title: "Mi portal" };

export default async function PortalPage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const { periodo: periodoParam } = await searchParams;
  const user = await requirePatient();
  const supabase = await createClient();
  // RLS: el paciente solo puede leer su propia ficha y mediciones.
  const { data: me } = await supabase.from("patients").select("id, first_name, goals").maybeSingle();
  const { data: ms } = await supabase
    .from("measurements")
    .select("id, measured_at, weight_kg, waist_cm, bmi, body_fat_pct, source")
    .order("measured_at", { ascending: true });

  const { data: myAppts } = await supabase.rpc("portal_appointments");
  const { count: planCount } = await supabase.from("diet_plans").select("id", { count: "exact", head: true });
  const hasPlan = (planCount ?? 0) > 0;
  const { data: dataConsent } = await supabase
    .from("consents")
    .select("granted")
    .eq("consent_type", "tratamiento_datos")
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: statusRows } = await supabase.rpc("portal_measurement_status");
  const mstatus = statusRows?.[0] ?? { mode: "desactivado", next_date: null, show_progress: true };
  const todayIso = new Date().toISOString().slice(0, 10);
  const canMeasure = mstatus.mode !== "desactivado" && !!mstatus.next_date && mstatus.next_date <= todayIso;
  const periodo = ["3m", "6m", "12m"].includes(periodoParam ?? "") ? periodoParam! : "todo";
  const days = periodo === "3m" ? 92 : periodo === "6m" ? 183 : periodo === "12m" ? 366 : null;
  const fromIso = isoDaysAgo(days);
  const nextAppts = (myAppts ?? []).filter((a) => a.status !== "cancelada" && new Date(a.starts_at) > new Date()).slice(0, 3);

  if (!me) {
    return <Alert tone="warning" title="Ficha no encontrada">Contacta con tu nutricionista.</Alert>;
  }
  const list = (ms ?? []).filter((m) => !fromIso || m.measured_at >= fromIso);
  const weight = list.filter((m) => m.weight_kg != null).map((m) => ({ date: m.measured_at, value: Number(m.weight_kg) }));
  const waist = list.filter((m) => m.waist_cm != null).map((m) => ({ date: m.measured_at, value: Number(m.waist_cm) }));

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-[-0.015em]">Hola, {me.first_name || user.fullName}</h1>
        <p className="mt-1 text-[13px] text-ink-muted">Aquí puedes seguir tu evolución y registrar tus mediciones entre consultas.</p>
      </div>

      {dataConsent?.granted !== true && (
        <Alert tone="warning" title="Revisa tus consentimientos">
          Para que tu nutricionista pueda gestionar tu seguimiento necesitamos tu consentimiento para el tratamiento de tus datos de salud.{" "}
          <a href="/portal/perfil#consentimientos" className="font-medium underline">
            Ir a mis consentimientos
          </a>
        </Alert>
      )}

      {me.goals.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {me.goals.map((g) => (
            <Badge key={g} tone="sage">
              {labelOf(GOAL_OPTIONS, g)}
            </Badge>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Mis próximas citas</CardTitle>
        </CardHeader>
        <CardContent className="text-[13px]">
          {nextAppts.length === 0 ? (
            <p className="text-ink-muted">No tienes citas programadas.</p>
          ) : (
            <ul className="grid gap-3 divide-y divide-sand-100">
              {nextAppts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 pt-3 first:pt-0">
                  <span className="font-medium">
                    {capitalizeFirst(new Date(a.starts_at).toLocaleString("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {a.mode === "online" ? "Online" : a.mode === "telefono" ? "Por teléfono" : "Presencial"} · {a.duration_min} min
                    {a.location && !a.meet_url ? ` · ${a.location}` : ""} ·{" "}
                    {a.status === "confirmada" ? (
                      <span className="font-medium text-sage-700">Confirmada</span>
                    ) : (
                      <span className="font-medium text-warning-700">Pendiente de confirmar</span>
                    )}
                    {a.meet_url && (
                      <>
                        {" · "}
                        <a href={a.meet_url} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline">
                          Unirse a Google Meet
                        </a>
                      </>
                    )}
                  </span>
                  {a.status === "pendiente" && (
                    <div className="w-full">
                      <AppointmentResponse id={a.id} response={a.patient_response} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {mstatus.mode !== "desactivado" && (
        <Card>
          <CardHeader>
            <CardTitle>Registrar medición</CardTitle>
            <CardDescription>
              {canMeasure
                ? "Pésate en ayunas y a la misma hora para que los datos sean comparables."
                : `Tu próximo registro estará disponible el ${formatDate(mstatus.next_date)}. Tu nutricionista ha marcado esta frecuencia para ti.`}
            </CardDescription>
          </CardHeader>
          {canMeasure && (
            <CardContent>
              <OwnMeasurementForm />
            </CardContent>
          )}
        </Card>
      )}

      {mstatus.show_progress && (ms ?? []).length > 0 && (
        <div className="flex w-fit gap-0.5 rounded-md bg-sand-100 p-0.5" aria-label="Periodo">
          {[
            ["3m", "3 meses"],
            ["6m", "6 meses"],
            ["12m", "12 meses"],
            ["todo", "Todo"],
          ].map(([k, l]) => (
            <a
              key={k}
              href={`/portal?periodo=${k}`}
              aria-current={periodo === k ? "true" : undefined}
              className={`rounded px-2.5 py-1 text-xs font-medium ${periodo === k ? "bg-white text-ink shadow-[0_0_0_1px_var(--color-sand-200)]" : "text-ink-muted hover:text-ink"}`}
            >
              {l}
            </a>
          ))}
        </div>
      )}
      {mstatus.show_progress && (
        <div className="grid gap-4 md:grid-cols-2">
          <MetricChart title="Peso" unit="kg" data={weight} />
          <MetricChart title="Cintura" unit="cm" data={waist} />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Mi plan nutricional</CardTitle>
        </CardHeader>
        <CardContent className="text-[13px] text-ink-muted">
          {hasPlan ? (
            <a href="/portal/plan" className="font-medium text-ink hover:underline">
              Ver mi plan, mis recomendaciones y mi lista de la compra →
            </a>
          ) : (
            "Cuando tu nutricionista apruebe tu plan, lo verás aquí con tu menú y tu lista de la compra."
          )}
        </CardContent>
      </Card>

      {mstatus.show_progress && list.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Historial</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-sand-200 text-left text-xs text-ink-muted">
                  <th className="px-5 py-2 font-medium">Fecha</th>
                  <th className="px-3 py-2 font-medium">Peso</th>
                  <th className="px-3 py-2 font-medium">Cintura</th>
                  <th className="px-3 py-2 font-medium">Registrado por</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {[...list].reverse().map((m) => (
                  <tr key={m.id} className="border-b border-sand-100 last:border-0">
                    <td className="px-5 py-2">{formatDate(m.measured_at)}</td>
                    <td className="px-3 py-2">{formatNumber(m.weight_kg, "kg")}</td>
                    <td className="px-3 py-2">{formatNumber(m.waist_cm, "cm")}</td>
                    <td className="px-3 py-2">{m.source === "patient" ? "Tú" : "Consulta"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
