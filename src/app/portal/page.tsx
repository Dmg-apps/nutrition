import type { Metadata } from "next";
import { MetricChart } from "@/components/charts/metric-chart";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/misc";
import { requirePatient } from "@/lib/auth";
import { GOAL_OPTIONS, labelOf } from "@/lib/patients/constants";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatNumber } from "@/lib/utils";
import { OwnMeasurementForm } from "./own-measurement-form";

export const metadata: Metadata = { title: "Mi portal" };

export default async function PortalPage() {
  const user = await requirePatient();
  const supabase = await createClient();
  // RLS: el paciente solo puede leer su propia ficha y mediciones.
  const { data: me } = await supabase.from("patients").select("id, first_name, goals").maybeSingle();
  const { data: ms } = await supabase
    .from("measurements")
    .select("id, measured_at, weight_kg, waist_cm, bmi, body_fat_pct, source")
    .order("measured_at", { ascending: true });

  if (!me) {
    return <Alert tone="warning" title="Ficha no encontrada">Contacta con tu nutricionista.</Alert>;
  }
  const list = ms ?? [];
  const weight = list.filter((m) => m.weight_kg != null).map((m) => ({ date: m.measured_at, value: Number(m.weight_kg) }));
  const waist = list.filter((m) => m.waist_cm != null).map((m) => ({ date: m.measured_at, value: Number(m.waist_cm) }));

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hola, {me.first_name || user.fullName}</h1>
        <p className="mt-1 text-sm text-ink-muted">Aquí puedes seguir tu evolución y registrar tus mediciones entre consultas.</p>
      </div>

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
          <CardTitle>Registrar medición</CardTitle>
          <CardDescription>Pésate en ayunas y a la misma hora para que los datos sean comparables.</CardDescription>
        </CardHeader>
        <CardContent>
          <OwnMeasurementForm />
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <MetricChart title="Peso" unit="kg" data={weight} />
        <MetricChart title="Cintura" unit="cm" data={waist} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mi plan nutricional</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-ink-muted">
          Cuando tu nutricionista apruebe tu plan, lo verás aquí con tu menú y tu lista de la compra.
        </CardContent>
      </Card>

      {list.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Historial</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto px-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-sand-200 text-left text-xs uppercase tracking-wide text-ink-muted">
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
