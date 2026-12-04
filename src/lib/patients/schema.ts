import { z } from "zod";
import { ageInYears } from "@/lib/nutrition/anthropometry";
import { eatingHours, parseTime } from "@/lib/nutrition/schedule";
import { optionalNumber, optionalText } from "@/lib/validation";
import { ALLERGEN_OPTIONS, DIET_OPTIONS, GOAL_OPTIONS, INTOLERANCE_OPTIONS } from "./constants";

const values = <T extends readonly { value: string }[]>(opts: T) =>
  opts.map((o) => o.value) as unknown as [T[number]["value"], ...T[number]["value"][]];

const bool = z
  .unknown()
  .optional()
  .transform((v) => v === true || v === "on" || v === "true");

const scale = optionalNumber(1, 5, "Escala").pipe(z.number().int().nullable());

export const femaleHealthSchema = z.object({
  menstrual_cycle: z.enum(["regular", "irregular", "ausente"]).nullable().catch(null),
  pms_symptoms: optionalText(1000),
  contraceptives: bool,
  contraceptive_type: optionalText(200),
  pregnant: bool,
  pregnancy_week: optionalNumber(1, 42, "Semana de gestación"),
  lactating: bool,
  lactation_months: optionalNumber(0, 36, "Meses de lactancia"),
  pcos: bool,
  endometriosis: bool,
  menopause_status: z.enum(["no", "perimenopausia", "menopausia"]).nullable().catch(null),
  hot_flashes: bool,
  bone_health: z.enum(["sin_riesgo", "riesgo", "osteopenia", "osteoporosis"]).nullable().catch(null),
});
export type FemaleHealth = z.infer<typeof femaleHealthSchema>;

export const maleHealthSchema = z.object({
  prostate_status: z.enum(["sin_alteraciones", "hbp", "en_seguimiento", "otro"]).nullable().catch(null),
  prostate_notes: optionalText(1000),
  energy_level: scale,
  libido_level: scale,
  cardiovascular_history: bool,
  cardiovascular_notes: optionalText(1000),
  visceral_fat: z.enum(["no_valorada", "baja", "moderada", "elevada"]).nullable().catch(null),
});
export type MaleHealth = z.infer<typeof maleHealthSchema>;

const timeString = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || /^\d{2}:\d{2}(:\d{2})?$/.test(v), "Hora no válida");

export const patientSchema = z
  .object({
    first_name: z.string().trim().min(1, "Obligatorio").max(80),
    last_name: z.string().trim().min(1, "Obligatorio").max(120),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .transform((v) => (v === "" ? null : v))
      .nullable()
      .optional()
      .transform((v) => v ?? null)
      .refine((v) => v === null || z.email().safeParse(v).success, "Correo no válido"),
    phone: optionalText(30),
    birth_date: z.iso.date("Fecha no válida"),
    sex: z.enum(["female", "male"], { error: "Selecciona el sexo biológico" }),
    occupation: optionalText(120),
    follow_up_frequency: z
      .enum(["", "semanal", "quincenal", "mensual"])
      .optional()
      .transform((v) => (v ? v : null)),
    activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),

    is_athlete: bool,
    sport: optionalText(120),
    training_hours_per_week: optionalNumber(0, 60, "Horas de entrenamiento"),

    medication: optionalText(),
    medical_history: optionalText(),
    family_history: optionalText(),
    sleep_quality: scale,
    stress_level: scale,
    hydration_liters: optionalNumber(0, 10, "Hidratación"),

    diet_type: z.enum(values(DIET_OPTIONS)),
    diet_type_other: optionalText(200),
    allergies: z.array(z.enum(values(ALLERGEN_OPTIONS))).default([]),
    intolerances: z.array(z.enum(values(INTOLERANCE_OPTIONS))).default([]),
    allergies_other: optionalText(500),
    aversions: z.array(z.string().trim().min(1).max(60)).max(50).default([]),
    aversions_notes: optionalText(500),

    fasting_enabled: bool,
    fasting_hours: optionalNumber(8, 23, "Horas de ayuno"),
    eating_window_start: timeString,
    eating_window_end: timeString,
    fasting_meals: optionalNumber(1, 6, "Comidas"),

    female_health: femaleHealthSchema.optional(),
    male_health: maleHealthSchema.optional(),
    other_clinical: optionalText(),

    goals: z.array(z.enum(values(GOAL_OPTIONS))).default([]),
    goals_notes: optionalText(),
  })
  .superRefine((p, ctx) => {
    const birth = new Date(`${p.birth_date}T00:00:00`);
    if (birth > new Date()) ctx.addIssue({ code: "custom", path: ["birth_date"], message: "La fecha no puede ser futura" });
    const age = ageInYears(p.birth_date);
    if (age > 120) ctx.addIssue({ code: "custom", path: ["birth_date"], message: "Fecha no válida" });

    if (p.diet_type === "otra" && !p.diet_type_other) {
      ctx.addIssue({ code: "custom", path: ["diet_type_other"], message: "Describe la modalidad" });
    }

    if (p.fasting_enabled) {
      if (p.fasting_hours == null) ctx.addIssue({ code: "custom", path: ["fasting_hours"], message: "Obligatorio" });
      if (!p.eating_window_start) ctx.addIssue({ code: "custom", path: ["eating_window_start"], message: "Obligatorio" });
      if (!p.eating_window_end) ctx.addIssue({ code: "custom", path: ["eating_window_end"], message: "Obligatorio" });
      if (p.fasting_meals == null) ctx.addIssue({ code: "custom", path: ["fasting_meals"], message: "Obligatorio" });
      if (p.fasting_hours != null && p.eating_window_start && p.eating_window_end) {
        if (parseTime(p.eating_window_start) === parseTime(p.eating_window_end)) {
          ctx.addIssue({ code: "custom", path: ["eating_window_end"], message: "Debe ser distinta del inicio" });
        } else {
          const eat = eatingHours(p.eating_window_start, p.eating_window_end);
          if (Math.abs(eat + p.fasting_hours - 24) > 0.01) {
            ctx.addIssue({
              code: "custom",
              path: ["eating_window_end"],
              message: `La ventana (${eat} h) más el ayuno (${p.fasting_hours} h) debe sumar 24 h`,
            });
          }
        }
      }
    }

    const fh = p.female_health;
    if (p.sex === "female" && fh) {
      if (fh.pregnant && fh.pregnancy_week == null) {
        ctx.addIssue({ code: "custom", path: ["female_health", "pregnancy_week"], message: "Indica la semana" });
      }
      if (fh.pregnant && fh.lactating) {
        // Posible (lactancia en tándem) pero poco habitual: lo permitimos.
      }
    }
    if (p.is_athlete && p.training_hours_per_week == null) {
      ctx.addIssue({ code: "custom", path: ["training_hours_per_week"], message: "Indica las horas semanales" });
    }
  })
  .transform((p) => ({
    ...p,
    // Solo se guarda el bloque del sexo biológico registrado.
    female_health: p.sex === "female" ? (p.female_health ?? {}) : {},
    male_health: p.sex === "male" ? (p.male_health ?? {}) : {},
    // Sin ayuno, se limpian los campos asociados.
    fasting_hours: p.fasting_enabled ? p.fasting_hours : null,
    eating_window_start: p.fasting_enabled ? p.eating_window_start : null,
    eating_window_end: p.fasting_enabled ? p.eating_window_end : null,
    fasting_meals: p.fasting_enabled ? p.fasting_meals : null,
    diet_type_other: p.diet_type === "otra" ? p.diet_type_other : null,
    sport: p.is_athlete ? p.sport : null,
    training_hours_per_week: p.is_athlete ? p.training_hours_per_week : null,
  }));

export type PatientInput = z.infer<typeof patientSchema>;

/**
 * Convierte el FormData del formulario (campos planos con prefijos `fh.` y
 * `mh.`, listas repetidas) en el objeto que valida `patientSchema`.
 */
export function patientFormDataToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const fh: Record<string, unknown> = {};
  const mh: Record<string, unknown> = {};
  const arrays = new Set(["allergies", "intolerances", "goals"]);
  for (const [key, raw] of fd.entries()) {
    if (typeof raw !== "string") continue;
    if (key.startsWith("$ACTION")) continue;
    if (key.startsWith("fh.")) fh[key.slice(3)] = raw;
    else if (key.startsWith("mh.")) mh[key.slice(3)] = raw;
    else if (arrays.has(key)) {
      const list = (out[key] as string[] | undefined) ?? [];
      list.push(raw);
      out[key] = list;
    }
    else if (key === "aversions") {
      out.aversions = raw
        .split(/[,\n;]/)
        .map((s) => s.trim())
        .filter(Boolean);
    } else out[key] = raw;
  }
  if (Object.keys(fh).length) out.female_health = fh;
  if (Object.keys(mh).length) out.male_health = mh;
  return out;
}
