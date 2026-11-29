export type BiologicalSex = "female" | "male";

export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";

export type BmrFormula = "mifflin_st_jeor" | "harris_benedict" | "katch_mcardle";

export type GoalKey =
  | "perdida_grasa"
  | "adelgazamiento"
  | "hipertrofia"
  | "aumento_masa_muscular"
  | "recomposicion"
  | "cambio_habitos"
  | "educacion_nutricional"
  | "control_glucosa"
  | "salud_osea"
  | "mantenimiento";

export type PregnancyStatus =
  | { kind: "none" }
  | { kind: "pregnant"; week: number }
  | { kind: "lactating"; monthsPostpartum: number };

export interface RequirementsInput {
  sex: BiologicalSex;
  ageYears: number;
  weightKg: number;
  heightCm: number;
  bodyFatPct?: number | null;
  activityLevel: ActivityLevel;
  formula: BmrFormula;
  goal: GoalKey;
  pregnancy: PregnancyStatus;
  athlete?: { trainingHoursPerWeek: number } | null;
  /** Carbohidratos muy bajos (dieta cetogénica). */
  ketogenic?: boolean;
  /** Sobrescrituras del profesional. */
  overrides?: {
    targetKcal?: number;
    proteinGPerKg?: number;
    fatPct?: number;
  };
}

export interface RequirementsResult {
  bmrKcal: number;
  formulaUsed: BmrFormula;
  activityFactor: number;
  tdeeKcal: number;
  goalAdjustmentPct: number;
  extraKcal: number;
  targetKcal: number;
  referenceWeightKg: number;
  referenceWeightKind: "actual" | "ajustado";
  proteinG: number;
  proteinGPerKg: number;
  fatG: number;
  fatPct: number;
  carbsG: number;
  carbsPct: number;
  fiberG: number;
  waterL: number;
  warnings: string[];
  notes: string[];
}
