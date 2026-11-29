"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Alert, Stat } from "@/components/ui/misc";
import { calculateRequirements, UnsupportedPatientError } from "@/lib/nutrition/requirements";
import { mealPlanSkeleton } from "@/lib/nutrition/schedule";
import type { ActivityLevel, BmrFormula, GoalKey, PregnancyStatus } from "@/lib/nutrition/types";
import { ACTIVITY_OPTIONS, GOAL_OPTIONS } from "@/lib/patients/constants";
import { formatNumber } from "@/lib/utils";

export interface CalculatorPatient {
  sex: "female" | "male";
  age: number;
  weightKg: number | null;
  heightCm: number | null;
  bodyFatPct: number | null;
  activityLevel: ActivityLevel;
  goals: string[];
  pregnancy: PregnancyStatus;
  trainingHoursPerWeek: number | null;
  ketogenic: boolean;
  fasting: { start: string; end: string; meals: number } | null;
}

const FORMULAS: Array<{ value: BmrFormula; label: string }> = [
  { value: "mifflin_st_jeor", label: "Mifflin-St Jeor (recomendada)" },
  { value: "harris_benedict", label: "Harris-Benedict revisada" },
  { value: "katch_mcardle", label: "Katch-McArdle (requiere % grasa)" },
];

/**
 * Calculadora de requerimientos: todo el cálculo lo hace el motor
 * determinista (src/lib/nutrition), en el navegador, sin IA.
 */
export function RequirementsCalculator({ patient }: { patient: CalculatorPatient }) {
  const firstGoal = (GOAL_OPTIONS.find((g) => patient.goals.includes(g.value))?.value ?? "mantenimiento") as GoalKey;
  const [formula, setFormula] = useState<BmrFormula>("mifflin_st_jeor");
  const [goal, setGoal] = useState<GoalKey>(firstGoal);
  const [activity, setActivity] = useState<ActivityLevel>(patient.activityLevel);
  const [kcalOverride, setKcalOverride] = useState("");
  const [proteinOverride, setProteinOverride] = useState("");
  const [fatOverride, setFatOverride] = useState("");
  const [meals, setMeals] = useState(patient.fasting?.meals ?? 5);

  const result = useMemo(() => {
    if (patient.weightKg == null || patient.heightCm == null) return { error: "missing" as const };
    const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));
    try {
      return {
        data: calculateRequirements({
          sex: patient.sex,
          ageYears: patient.age,
          weightKg: patient.weightKg,
          heightCm: patient.heightCm,
          bodyFatPct: patient.bodyFatPct,
          activityLevel: activity,
          formula,
          goal,
          pregnancy: patient.pregnancy,
          athlete: patient.trainingHoursPerWeek ? { trainingHoursPerWeek: patient.trainingHoursPerWeek } : null,
          ketogenic: patient.ketogenic,
          overrides: { targetKcal: n(kcalOverride), proteinGPerKg: n(proteinOverride), fatPct: n(fatOverride) },
        }),
      };
    } catch (err) {
      return { error: err instanceof UnsupportedPatientError || err instanceof RangeError ? err.message : "No se pudo calcular." };
    }
  }, [patient, activity, formula, goal, kcalOverride, proteinOverride, fatOverride]);

  const window = patient.fasting ?? { start: "08:00", end: "21:30" };
  const skeleton = "data" in result && result.data ? safeSkeleton(result.data.targetKcal, meals, window) : null;

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Parámetros</CardTitle>
          <CardDescription>
            Calculado con la última medición ({formatNumber(patient.weightKg, "kg")}, {formatNumber(patient.heightCm, "cm")}
            {patient.bodyFatPct != null && `, ${formatNumber(patient.bodyFatPct)} % grasa`}). Las cifras no se guardan
            hasta generar un plan.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Fórmula de metabolismo basal" htmlFor="calc_formula">
            <Select id="calc_formula" value={formula} onChange={(e) => setFormula(e.target.value as BmrFormula)}>
              {FORMULAS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Objetivo" htmlFor="calc_goal">
            <Select id="calc_goal" value={goal} onChange={(e) => setGoal(e.target.value as GoalKey)}>
              {GOAL_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Actividad física" htmlFor="calc_activity">
            <Select id="calc_activity" value={activity} onChange={(e) => setActivity(e.target.value as ActivityLevel)}>
              {ACTIVITY_OPTIONS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Calorías objetivo (opcional)" htmlFor="calc_kcal" hint="Vacío = cálculo automático">
            <Input id="calc_kcal" inputMode="numeric" value={kcalOverride} onChange={(e) => setKcalOverride(e.target.value)} />
          </Field>
          <Field label="Proteína g/kg (opcional)" htmlFor="calc_prot" hint="Vacío = según objetivo">
            <Input id="calc_prot" inputMode="decimal" value={proteinOverride} onChange={(e) => setProteinOverride(e.target.value)} />
          </Field>
          <Field label="% grasas (opcional)" htmlFor="calc_fat" hint="Vacío = 30 %">
            <Input id="calc_fat" inputMode="decimal" value={fatOverride} onChange={(e) => setFatOverride(e.target.value)} disabled={patient.ketogenic} />
          </Field>
        </CardContent>
      </Card>

      {"error" in result ? (
        <Alert tone="warning" title="No se puede calcular todavía">
          {result.error === "missing" ? "Registra al menos una medición con peso y altura en la pestaña Antropometría." : result.error}
        </Alert>
      ) : (
        result.data && (
          <>
            {result.data.warnings.length > 0 && (
              <Alert tone="warning" title="Revisa estos puntos">
                <ul className="list-disc pl-4">
                  {result.data.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </Alert>
            )}
            <Card>
              <CardHeader>
                <CardTitle>Requerimientos estimados</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-6">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Stat label="Metabolismo basal" value={`${result.data.bmrKcal} kcal`} hint={FORMULAS.find((f) => f.value === result.data!.formulaUsed)?.label.split(" (")[0]} />
                  <Stat label="Gasto total" value={`${result.data.tdeeKcal} kcal`} hint={`× ${result.data.activityFactor}`} />
                  <Stat
                    label="Calorías objetivo"
                    value={`${result.data.targetKcal} kcal`}
                    hint={[
                      result.data.goalAdjustmentPct ? `${result.data.goalAdjustmentPct > 0 ? "+" : ""}${result.data.goalAdjustmentPct} %` : "Sin ajuste",
                      result.data.extraKcal ? `+${result.data.extraKcal} kcal embarazo/lactancia` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                  <Stat label="Agua total" value={`${formatNumber(result.data.waterL)} L`} hint="Bebidas + alimentos" />
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-sand-200 pt-6 sm:grid-cols-4">
                  <Stat label="Proteínas" value={`${result.data.proteinG} g`} hint={`${result.data.proteinGPerKg} g/kg (peso ${result.data.referenceWeightKind})`} />
                  <Stat label="Hidratos" value={`${result.data.carbsG} g`} hint={`${result.data.carbsPct} % de la energía`} />
                  <Stat label="Grasas" value={`${result.data.fatG} g`} hint={`${result.data.fatPct} % de la energía`} />
                  <Stat label="Fibra" value={`${result.data.fiberG} g`} hint="≥ 25 g o 14 g/1000 kcal" />
                </div>
                {result.data.notes.length > 0 && (
                  <ul className="grid gap-1 text-xs text-ink-muted">
                    {result.data.notes.map((n) => (
                      <li key={n}>· {n}</li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Reparto por comidas</CardTitle>
                <CardDescription>
                  {patient.fasting
                    ? `Dentro de la ventana de ayuno intermitente (${patient.fasting.start}–${patient.fasting.end}).`
                    : "Horario orientativo de 08:00 a 21:30."}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <Field label="Número de comidas" htmlFor="calc_meals" className="max-w-40">
                  <Select id="calc_meals" value={meals} onChange={(e) => setMeals(Number(e.target.value))}>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </Select>
                </Field>
                {skeleton && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-sand-200 text-left text-xs uppercase tracking-wide text-ink-muted">
                          <th className="py-2 pr-4 font-medium">Comida</th>
                          <th className="py-2 pr-4 font-medium">Hora</th>
                          <th className="py-2 pr-4 text-right font-medium">%</th>
                          <th className="py-2 text-right font-medium">kcal</th>
                        </tr>
                      </thead>
                      <tbody className="tabular-nums">
                        {skeleton.map((m) => (
                          <tr key={m.slot} className="border-b border-sand-100 last:border-0">
                            <td className="py-2 pr-4">{m.label}</td>
                            <td className="py-2 pr-4">{m.time}</td>
                            <td className="py-2 pr-4 text-right">{m.pct}</td>
                            <td className="py-2 text-right">{m.kcal}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )
      )}
    </div>
  );
}

function safeSkeleton(kcal: number, meals: number, window: { start: string; end: string }) {
  try {
    return mealPlanSkeleton(kcal, meals, window);
  } catch {
    return null;
  }
}
