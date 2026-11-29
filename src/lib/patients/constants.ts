export const SEX_LABEL = { female: "Mujer", male: "Hombre" } as const;

export const ACTIVITY_OPTIONS = [
  { value: "sedentary", label: "Sedentaria", hint: "Trabajo sentado, sin ejercicio" },
  { value: "light", label: "Ligera", hint: "Ejercicio 1-3 días/semana" },
  { value: "moderate", label: "Moderada", hint: "Ejercicio 3-5 días/semana" },
  { value: "active", label: "Activa", hint: "Ejercicio intenso 6-7 días/semana" },
  { value: "very_active", label: "Muy activa", hint: "Trabajo físico + entrenamiento diario" },
] as const;

export const DIET_OPTIONS = [
  { value: "omnivora", label: "Omnívora" },
  { value: "vegetariana", label: "Vegetariana" },
  { value: "ovolactovegetariana", label: "Ovolactovegetariana" },
  { value: "ovovegetariana", label: "Ovovegetariana" },
  { value: "lactovegetariana", label: "Lactovegetariana" },
  { value: "vegana", label: "Vegana" },
  { value: "pescetariana", label: "Pescetariana" },
  { value: "keto", label: "Keto" },
  { value: "sin_gluten", label: "Sin gluten / sin TACC" },
  { value: "otra", label: "Otra modalidad" },
] as const;

/** Los 14 alérgenos de declaración obligatoria (Reglamento UE 1169/2011). */
export const ALLERGEN_OPTIONS = [
  { value: "gluten", label: "Gluten" },
  { value: "crustaceos", label: "Crustáceos" },
  { value: "moluscos", label: "Moluscos" },
  { value: "huevo", label: "Huevo" },
  { value: "pescado", label: "Pescado" },
  { value: "cacahuete", label: "Cacahuete" },
  { value: "soja", label: "Soja" },
  { value: "leche", label: "Leche (proteína)" },
  { value: "frutos_cascara", label: "Frutos de cáscara" },
  { value: "apio", label: "Apio" },
  { value: "mostaza", label: "Mostaza" },
  { value: "sesamo", label: "Sésamo" },
  { value: "sulfitos", label: "Sulfitos" },
  { value: "altramuces", label: "Altramuces" },
] as const;

export const INTOLERANCE_OPTIONS = [
  { value: "lactosa", label: "Lactosa" },
  { value: "gluten_no_celiaca", label: "Sensibilidad al gluten no celíaca" },
  { value: "fructosa", label: "Fructosa" },
  { value: "sorbitol", label: "Sorbitol" },
  { value: "histamina", label: "Histamina" },
] as const;

export const GOAL_OPTIONS = [
  { value: "perdida_grasa", label: "Pérdida de grasa" },
  { value: "adelgazamiento", label: "Adelgazamiento" },
  { value: "hipertrofia", label: "Hipertrofia" },
  { value: "aumento_masa_muscular", label: "Aumento de masa muscular" },
  { value: "recomposicion", label: "Recomposición corporal" },
  { value: "cambio_habitos", label: "Cambio de hábitos" },
  { value: "educacion_nutricional", label: "Educación nutricional" },
  { value: "control_glucosa", label: "Control de glucosa" },
  { value: "salud_osea", label: "Salud ósea" },
  { value: "mantenimiento", label: "Mantenimiento" },
] as const;

export const FASTING_PRESETS = [12, 14, 16, 18, 20] as const;

export const SCALE_1_5_LABEL: Record<number, string> = {
  1: "Muy mala/bajo",
  2: "Mala/bajo",
  3: "Regular",
  4: "Buena/alto",
  5: "Muy buena/alto",
};

export const SLEEP_LABEL: Record<number, string> = {
  1: "Muy mala",
  2: "Mala",
  3: "Regular",
  4: "Buena",
  5: "Muy buena",
};

export const STRESS_LABEL: Record<number, string> = {
  1: "Muy bajo",
  2: "Bajo",
  3: "Moderado",
  4: "Alto",
  5: "Muy alto",
};

export function labelOf<T extends readonly { value: string; label: string }[]>(options: T, value: string | null | undefined) {
  return options.find((o) => o.value === value)?.label ?? value ?? "—";
}

export const CONSENT_TYPES = [
  {
    value: "tratamiento_datos",
    label: "Tratamiento de datos de salud",
    description: "Necesario para gestionar la ficha clínica y el seguimiento nutricional (art. 9.2 RGPD).",
  },
  {
    value: "tratamiento_ia",
    label: "Uso de herramientas de IA",
    description: "Análisis de documentos y apoyo a la elaboración de planes con datos seudonimizados.",
  },
  {
    value: "comunicaciones",
    label: "Comunicaciones y recordatorios",
    description: "Recordatorios de citas y mensajes relacionados con el seguimiento.",
  },
] as const;

export const CONSENT_VERSION = "2026-11";
