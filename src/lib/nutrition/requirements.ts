/**
 * Motor determinista de requerimientos nutricionales.
 *
 * La IA NUNCA calcula estas cifras: las calcula este módulo, con fórmulas
 * publicadas y tests. La IA solo recibirá el resultado como restricción.
 *
 * Referencias principales:
 *  - Mifflin MD, St Jeor ST et al. Am J Clin Nutr 1990;51:241-7.
 *  - Roza AM, Shizgal HM (Harris-Benedict revisada). Am J Clin Nutr 1984;40:168-82.
 *  - Katch-McArdle: 370 + 21,6 × masa libre de grasa (kg).
 *  - EFSA (2013) Scientific Opinion on Dietary Reference Values for energy
 *    (embarazo: +70/+260/+500 kcal por trimestre; lactancia: +500 kcal).
 *  - EFSA (2012) DRV for protein (embarazo +1/+9/+28 g; lactancia +19 g / +13 g).
 *  - EFSA (2010) DRV for water (2,0 L mujer / 2,5 L hombre; +0,3 embarazo; +0,7 lactancia).
 *  - EFSA (2010) DRV for carbohydrates and dietary fibre (25 g/día de fibra).
 *  - ISSN Position Stand: protein and exercise (2017): 1,4–2,0 g/kg/día.
 *  - ACSM/AND/DC Joint Position (2016): hidratos 3–12 g/kg según volumen.
 *  - PROT-AGE (2013): ≥ 1,0–1,2 g/kg/día en ≥ 65 años.
 */
import { adjustedBodyWeightKg, bmi, leanBodyMassKg } from "./anthropometry";
import type {
  ActivityLevel,
  BmrFormula,
  GoalKey,
  PregnancyStatus,
  RequirementsInput,
  RequirementsResult,
} from "./types";

export class UnsupportedPatientError extends Error {}

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/** Ajuste calórico sobre el gasto total, por objetivo (fracción). */
export const GOAL_ADJUSTMENT: Record<GoalKey, number> = {
  perdida_grasa: -0.15,
  adelgazamiento: -0.2,
  hipertrofia: 0.1,
  aumento_masa_muscular: 0.1,
  recomposicion: -0.05,
  cambio_habitos: 0,
  educacion_nutricional: 0,
  control_glucosa: 0,
  salud_osea: 0,
  mantenimiento: 0,
};

/** Proteína por defecto (g/kg de peso de referencia) por objetivo. */
export const GOAL_PROTEIN_G_PER_KG: Record<GoalKey, number> = {
  perdida_grasa: 1.6,
  adelgazamiento: 1.6,
  hipertrofia: 1.8,
  aumento_masa_muscular: 1.8,
  recomposicion: 1.8,
  cambio_habitos: 1.0,
  educacion_nutricional: 1.0,
  control_glucosa: 1.0,
  salud_osea: 1.2,
  mantenimiento: 1.0,
};

const DEFAULT_FAT_PCT = 30;
const KETO_CARBS_G = 30;
const MAX_PROTEIN_G_PER_KG = 2.2;

export function bmrMifflinStJeor(sex: "female" | "male", weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
}

export function bmrHarrisBenedict(sex: "female" | "male", weightKg: number, heightCm: number, age: number): number {
  return sex === "male"
    ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * age
    : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * age;
}

export function bmrKatchMcArdle(leanMassKg: number): number {
  return 370 + 21.6 * leanMassKg;
}

/** Trimestre de embarazo a partir de la semana de gestación. */
export function trimester(week: number): 1 | 2 | 3 {
  if (week <= 13) return 1;
  if (week <= 27) return 2;
  return 3;
}

export function pregnancyExtras(status: PregnancyStatus): { kcal: number; proteinG: number; waterL: number } {
  switch (status.kind) {
    case "none":
      return { kcal: 0, proteinG: 0, waterL: 0 };
    case "pregnant": {
      const t = trimester(status.week);
      return {
        kcal: t === 1 ? 70 : t === 2 ? 260 : 500,
        proteinG: t === 1 ? 1 : t === 2 ? 9 : 28,
        waterL: 0.3,
      };
    }
    case "lactating":
      return {
        kcal: 500,
        proteinG: status.monthsPostpartum <= 6 ? 19 : 13,
        waterL: 0.7,
      };
  }
}

/** Rango orientativo de hidratos (g/kg/día) según horas de entrenamiento semanales. */
export function athleteCarbRangeGPerKg(trainingHoursPerWeek: number): [number, number] {
  if (trainingHoursPerWeek < 5) return [3, 5];
  if (trainingHoursPerWeek < 10) return [5, 7];
  if (trainingHoursPerWeek < 20) return [6, 10];
  return [8, 12];
}

export function calculateRequirements(input: RequirementsInput): RequirementsResult {
  const warnings: string[] = [];
  const notes: string[] = [];
  const { sex, ageYears, weightKg, heightCm, activityLevel, goal, pregnancy } = input;

  if (ageYears < 18) {
    throw new UnsupportedPatientError(
      "El cálculo automático para menores de 18 años todavía no está disponible (requiere fórmulas pediátricas y percentiles OMS).",
    );
  }
  if (!(weightKg > 0 && weightKg < 400)) throw new RangeError("Peso fuera de rango");
  if (!(heightCm > 100 && heightCm < 250)) throw new RangeError("Altura fuera de rango");
  if (pregnancy.kind !== "none" && sex !== "female") {
    throw new RangeError("Embarazo/lactancia solo aplica a sexo biológico femenino");
  }
  if (pregnancy.kind === "pregnant" && !(pregnancy.week >= 1 && pregnancy.week <= 42)) {
    throw new RangeError("Semana de gestación fuera de rango (1-42)");
  }

  // 1. Metabolismo basal
  let formulaUsed: BmrFormula = input.formula;
  let bmrKcal: number;
  if (formulaUsed === "katch_mcardle") {
    if (input.bodyFatPct == null) {
      warnings.push("Katch-McArdle requiere % de grasa corporal; se ha usado Mifflin-St Jeor.");
      formulaUsed = "mifflin_st_jeor";
      bmrKcal = bmrMifflinStJeor(sex, weightKg, heightCm, ageYears);
    } else {
      bmrKcal = bmrKatchMcArdle(leanBodyMassKg(weightKg, input.bodyFatPct));
    }
  } else if (formulaUsed === "harris_benedict") {
    bmrKcal = bmrHarrisBenedict(sex, weightKg, heightCm, ageYears);
  } else {
    bmrKcal = bmrMifflinStJeor(sex, weightKg, heightCm, ageYears);
  }
  bmrKcal = Math.round(bmrKcal);

  // 2. Gasto energético total
  const activityFactor = ACTIVITY_FACTORS[activityLevel];
  const tdeeKcal = Math.round(bmrKcal * activityFactor);

  // 3. Ajuste por objetivo
  let goalAdjustmentPct = GOAL_ADJUSTMENT[goal] * 100;
  if (pregnancy.kind !== "none" && goalAdjustmentPct < 0) {
    warnings.push("No se aplica déficit calórico durante el embarazo o la lactancia.");
    goalAdjustmentPct = 0;
  }

  // 4. Suplemento energético por embarazo/lactancia
  const extras = pregnancyExtras(pregnancy);
  if (pregnancy.kind === "lactating") {
    notes.push("Lactancia: +500 kcal orientativas (lactancia exclusiva). Ajustar si es mixta.");
  }

  const computedTarget = Math.round(tdeeKcal * (1 + goalAdjustmentPct / 100) + extras.kcal);
  const targetKcal = input.overrides?.targetKcal != null ? Math.round(input.overrides.targetKcal) : computedTarget;
  if (input.overrides?.targetKcal != null) notes.push("Calorías objetivo fijadas manualmente por el profesional.");

  if (targetKcal < bmrKcal) {
    warnings.push(`Las calorías objetivo (${targetKcal} kcal) están por debajo del metabolismo basal (${bmrKcal} kcal).`);
  }
  const floor = sex === "female" ? 1200 : 1500;
  if (targetKcal < floor) {
    warnings.push(`Aporte inferior a ${floor} kcal: requiere supervisión estrecha.`);
  }

  // 5. Proteína
  const currentBmi = bmi(weightKg, heightCm);
  const useAdjusted = currentBmi >= 30;
  const referenceWeightKg = useAdjusted ? adjustedBodyWeightKg(weightKg, heightCm) : weightKg;
  if (useAdjusted) notes.push("IMC ≥ 30: la proteína se calcula sobre el peso ajustado.");

  let proteinGPerKg = input.overrides?.proteinGPerKg ?? GOAL_PROTEIN_G_PER_KG[goal];
  if (input.overrides?.proteinGPerKg == null) {
    if (input.athlete && input.athlete.trainingHoursPerWeek > 0) proteinGPerKg = Math.max(proteinGPerKg, 1.6);
    if (ageYears >= 65) proteinGPerKg = Math.max(proteinGPerKg, 1.2);
  }
  if (proteinGPerKg > MAX_PROTEIN_G_PER_KG) {
    warnings.push(`Proteína por encima de ${MAX_PROTEIN_G_PER_KG} g/kg: revisar función renal y justificación.`);
  }
  const proteinG = Math.round(proteinGPerKg * referenceWeightKg + extras.proteinG);
  if (extras.proteinG > 0) notes.push(`Incluye +${extras.proteinG} g de proteína por embarazo/lactancia (EFSA).`);

  // 6. Grasas e hidratos
  const proteinKcal = proteinG * 4;
  let fatG: number;
  let carbsG: number;
  if (input.ketogenic) {
    carbsG = KETO_CARBS_G;
    fatG = Math.max(0, Math.round((targetKcal - proteinKcal - carbsG * 4) / 9));
    notes.push(`Pauta cetogénica: hidratos fijados en ${KETO_CARBS_G} g/día.`);
    if (pregnancy.kind !== "none") warnings.push("La dieta cetogénica no se recomienda en embarazo ni lactancia.");
  } else {
    const fatPctTarget = input.overrides?.fatPct ?? DEFAULT_FAT_PCT;
    if (fatPctTarget < 20) warnings.push("Grasas por debajo del 20 % de la energía.");
    fatG = Math.round((targetKcal * fatPctTarget) / 100 / 9);
    const remaining = targetKcal - proteinKcal - fatG * 9;
    if (remaining < 0) {
      warnings.push("Proteína y grasas superan las calorías objetivo: revisar el reparto.");
    }
    carbsG = Math.max(0, Math.round(remaining / 4));
    const minCarbs = pregnancy.kind === "pregnant" ? 175 : pregnancy.kind === "lactating" ? 210 : 130;
    if (carbsG < minCarbs) {
      warnings.push(`Hidratos (${carbsG} g) por debajo del mínimo orientativo de ${minCarbs} g/día.`);
    }
  }

  if (input.athlete && input.athlete.trainingHoursPerWeek > 0 && !input.ketogenic) {
    const [lo, hi] = athleteCarbRangeGPerKg(input.athlete.trainingHoursPerWeek);
    const perKg = carbsG / weightKg;
    if (perKg < lo) {
      warnings.push(
        `Hidratos (${perKg.toFixed(1)} g/kg) por debajo del rango orientativo ${lo}–${hi} g/kg para su volumen de entrenamiento.`,
      );
    } else if (perKg > hi) {
      notes.push(`Hidratos (${perKg.toFixed(1)} g/kg) por encima del rango orientativo ${lo}–${hi} g/kg.`);
    }
  }

  const totalKcal = proteinG * 4 + fatG * 9 + carbsG * 4;
  const fatPct = totalKcal > 0 ? Math.round(((fatG * 9) / totalKcal) * 100) : 0;
  const carbsPct = totalKcal > 0 ? Math.round(((carbsG * 4) / totalKcal) * 100) : 0;

  // 7. Fibra y agua
  const fiberG = Math.round(Math.max(25, (14 * targetKcal) / 1000));
  const waterL = Math.round(((sex === "female" ? 2.0 : 2.5) + extras.waterL) * 10) / 10;
  notes.push("Agua: ingesta total recomendada (bebidas + alimentos). Añadir pérdidas por ejercicio y calor.");

  return {
    bmrKcal,
    formulaUsed,
    activityFactor,
    tdeeKcal,
    goalAdjustmentPct,
    extraKcal: extras.kcal,
    targetKcal,
    referenceWeightKg,
    referenceWeightKind: useAdjusted ? "ajustado" : "actual",
    proteinG,
    proteinGPerKg: Math.round(proteinGPerKg * 100) / 100,
    fatG,
    fatPct,
    carbsG,
    carbsPct,
    fiberG,
    waterL,
    warnings,
    notes,
  };
}
