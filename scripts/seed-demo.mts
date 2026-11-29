/**
 * Datos de DEMOSTRACIÓN 100 % ficticios (nombres inventados, sin datos reales).
 * Solo para el entorno local: se niega a ejecutarse contra un Supabase remoto.
 *
 *   npm run seed:demo
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) {
  console.error("seed:demo solo se ejecuta contra Supabase local. URL actual:", url);
  process.exit(1);
}
const admin = createClient(url, secret, { auth: { persistSession: false } });

const DEMO_PASSWORD = "Demo-Nutri2026";
const NUTRI_EMAIL = "demo@nutrilife.local";
const PATIENT_EMAIL = "paciente@nutrilife.local";

async function ensureUser(email: string) {
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = list.users.find((u) => u.email === email);
  if (existing) await admin.auth.admin.deleteUser(existing.id);
  const { data, error } = await admin.auth.admin.createUser({ email, password: DEMO_PASSWORD, email_confirm: true });
  if (error || !data.user) throw error;
  return data.user.id;
}

// Limpieza de una demo anterior
await admin.from("clinics").delete().eq("name", "Consulta Demo NutriLife");

const nutriId = await ensureUser(NUTRI_EMAIL);
const { data: clinic } = await admin
  .from("clinics")
  .insert({ name: "Consulta Demo NutriLife", professional_name: "Álex Demo", professional_id: "DEMO-0000", email: NUTRI_EMAIL })
  .select("id")
  .single();
if (!clinic) throw new Error("No se pudo crear la consulta demo");
await admin.from("profiles").insert({ id: nutriId, clinic_id: clinic.id, role: "nutritionist", full_name: "Álex Demo" });

const today = new Date();
const daysAgo = (n: number) => new Date(today.getTime() - n * 86_400_000).toISOString().slice(0, 10);
const monthsAgoTs = (n: number) => new Date(today.getFullYear(), today.getMonth() - n, 10).toISOString();

type Seed = {
  patient: Record<string, unknown>;
  start: { w: number; h: number; fat?: number; waist?: number; hip?: number; muscle?: number };
  trend: number; // kg por medición
  visits: number;
  lastVisitDaysAgo: number;
  createdMonthsAgo: number;
};

const seeds: Seed[] = [
  {
    patient: {
      first_name: "Lucía", last_name: "Martín Ficticia", birth_date: "1991-03-14", sex: "female", email: PATIENT_EMAIL,
      occupation: "Diseñadora gráfica", activity_level: "light", diet_type: "omnivora", allergies: ["frutos_cascara"],
      intolerances: ["lactosa"], aversions: ["hígado", "coliflor"], goals: ["perdida_grasa", "cambio_habitos"],
      sleep_quality: 3, stress_level: 4, hydration_liters: 1.2,
      fasting_enabled: true, fasting_hours: 16, eating_window_start: "12:00", eating_window_end: "20:00", fasting_meals: 3,
      self_measurement: "semanal",
      female_health: { menstrual_cycle: "regular", contraceptives: false, pregnant: false, lactating: false, pcos: false, endometriosis: false, hot_flashes: false },
    },
    start: { w: 74.5, h: 165, fat: 33, waist: 86, hip: 104 }, trend: -0.8, visits: 7, lastVisitDaysAgo: 6, createdMonthsAgo: 5,
  },
  {
    patient: {
      first_name: "Carmen", last_name: "Ruiz Inventada", birth_date: "1994-08-02", sex: "female", activity_level: "moderate",
      diet_type: "ovolactovegetariana", goals: ["educacion_nutricional"], hydration_liters: 1.8,
      female_health: { pregnant: true, pregnancy_week: 22, lactating: false, contraceptives: false, pcos: false, endometriosis: false, hot_flashes: false },
    },
    start: { w: 63, h: 168 }, trend: 0.5, visits: 4, lastVisitDaysAgo: 12, createdMonthsAgo: 3,
  },
  {
    patient: {
      first_name: "Javier", last_name: "López Ejemplo", birth_date: "1972-11-20", sex: "male", activity_level: "sedentary",
      occupation: "Administrativo", diet_type: "omnivora", goals: ["control_glucosa", "perdida_grasa"], medication: "Metformina 850 mg (pauta médica)",
      family_history: "Padre con diabetes tipo 2", sleep_quality: 2, stress_level: 3,
      male_health: { prostate_status: "sin_alteraciones", cardiovascular_history: false, visceral_fat: "elevada", energy_level: 2, libido_level: 3 },
    },
    start: { w: 98, h: 176, fat: 31, waist: 108, hip: 106 }, trend: -1.1, visits: 6, lastVisitDaysAgo: 45, createdMonthsAgo: 4,
  },
  {
    patient: {
      first_name: "Marta", last_name: "Gómez Prueba", birth_date: "1996-01-30", sex: "female", activity_level: "active",
      diet_type: "vegana", goals: ["hipertrofia"], is_athlete: true, sport: "Escalada", training_hours_per_week: 9,
      female_health: { menstrual_cycle: "irregular", pregnant: false, lactating: false, contraceptives: true, contraceptive_type: "DIU hormonal", pcos: false, endometriosis: false, hot_flashes: false },
    },
    start: { w: 56, h: 162, fat: 21, muscle: 24.5 }, trend: 0.3, visits: 5, lastVisitDaysAgo: 3, createdMonthsAgo: 2,
  },
  {
    patient: {
      first_name: "Andrés", last_name: "Navarro Ficticio", birth_date: "1988-06-11", sex: "male", activity_level: "very_active",
      diet_type: "omnivora", goals: ["recomposicion"], is_athlete: true, sport: "Triatlón", training_hours_per_week: 14, allergies: ["crustaceos"],
      male_health: { cardiovascular_history: false, visceral_fat: "baja" },
    },
    start: { w: 78, h: 181, fat: 15, muscle: 37 }, trend: -0.2, visits: 3, lastVisitDaysAgo: 20, createdMonthsAgo: 1,
  },
  {
    patient: {
      first_name: "Rosa", last_name: "Iglesias Demo", birth_date: "1966-09-05", sex: "female", activity_level: "light",
      diet_type: "sin_gluten", allergies: ["gluten"], goals: ["salud_osea"],
      female_health: { menopause_status: "menopausia", hot_flashes: true, bone_health: "osteopenia", pregnant: false, lactating: false, contraceptives: false, pcos: false, endometriosis: false },
    },
    start: { w: 67, h: 158, waist: 88, hip: 102 }, trend: -0.3, visits: 2, lastVisitDaysAgo: 70, createdMonthsAgo: 0,
  },
  {
    patient: {
      first_name: "Pablo", last_name: "Serrano Ejemplo", birth_date: "1999-12-24", sex: "male", activity_level: "moderate",
      diet_type: "pescetariana", goals: ["aumento_masa_muscular"], aversions: ["setas"],
    },
    start: { w: 66, h: 178 }, trend: 0.4, visits: 0, lastVisitDaysAgo: 0, createdMonthsAgo: 0,
  },
];

let portalPatientId: string | null = null;
for (const s of seeds) {
  const { data: p, error } = await admin
    .from("patients")
    .insert({ ...s.patient, clinic_id: clinic.id, created_at: monthsAgoTs(s.createdMonthsAgo) } as never)
    .select("id, email")
    .single();
  if (error || !p) throw error;
  if (p.email === PATIENT_EMAIL) portalPatientId = p.id;

  const rows = Array.from({ length: s.visits }, (_, i) => {
    const visitsLeft = s.visits - 1 - i;
    const w = +(s.start.w + s.trend * i).toFixed(1);
    return {
      patient_id: p.id,
      clinic_id: clinic.id,
      measured_at: daysAgo(s.lastVisitDaysAgo + visitsLeft * 21),
      weight_kg: w,
      height_cm: s.start.h,
      body_fat_pct: s.start.fat != null ? +(s.start.fat + s.trend * 0.45 * i).toFixed(1) : null,
      muscle_mass_kg: s.start.muscle != null ? +(s.start.muscle + 0.15 * i).toFixed(1) : null,
      waist_cm: s.start.waist != null ? +(s.start.waist + s.trend * 0.9 * i).toFixed(1) : null,
      hip_cm: s.start.hip != null ? +(s.start.hip + s.trend * 0.5 * i).toFixed(1) : null,
    };
  });
  if (rows.length) await admin.from("measurements").insert(rows);
  if (s.visits > 0) {
    await admin.from("consultation_notes").insert({
      patient_id: p.id,
      clinic_id: clinic.id,
      note_date: daysAgo(s.lastVisitDaysAgo),
      title: "Seguimiento",
      content: "Nota ficticia de demostración: buena adherencia, se mantiene la pauta y se revisan horarios.",
    });
    await admin.from("consents").insert([
      { patient_id: p.id, clinic_id: clinic.id, consent_type: "tratamiento_datos", version: "2026-11", granted: true },
      { patient_id: p.id, clinic_id: clinic.id, consent_type: "tratamiento_ia", version: "2026-11", granted: true },
    ]);
  }
}

// Recetas de ejemplo (ingredientes del catálogo base USDA SR28)
async function foodId(name: string) {
  const { data } = await admin.from("foods").select("id").is("clinic_id", null).eq("name", name).single();
  if (!data) throw new Error(`Falta el alimento base «${name}»`);
  return data.id;
}
const recipes: Array<{ name: string; meal_types: string[]; servings: number; prep_minutes: number; instructions: string; tags: string[]; items: Array<[string, number, string?]> }> = [
  {
    name: "Gachas de avena con frutos rojos",
    meal_types: ["desayuno"],
    servings: 1,
    prep_minutes: 10,
    instructions: "Calienta la leche con la avena a fuego medio 5 minutos.\nSirve con los arándanos y la canela por encima.",
    tags: ["Rápida"],
    items: [["Copos de avena", 50], ["Leche semidesnatada", 200], ["Arándanos", 80], ["Canela", 1, "una pizca"]],
  },
  {
    name: "Bowl de lentejas con verduras asadas",
    meal_types: ["comida", "cena"],
    servings: 2,
    prep_minutes: 35,
    instructions: "Asa el pimiento, el calabacín y la cebolla a 200 °C durante 25 minutos.\nMezcla con las lentejas cocidas y aliña con aceite de oliva y comino.",
    tags: ["Batch cooking", "Apta para llevar"],
    items: [["Lentejas (cocidas)", 300], ["Pimiento rojo", 150], ["Calabacín", 200], ["Cebolla", 80], ["Aceite de oliva", 15, "1 cucharada"], ["Comino", 2]],
  },
  {
    name: "Salmón al horno con patata y brócoli",
    meal_types: ["comida", "cena"],
    servings: 1,
    prep_minutes: 30,
    instructions: "Hornea la patata en rodajas 15 minutos a 200 °C.\nAñade el salmón y el brócoli y hornea 12 minutos más.",
    tags: [],
    items: [["Salmón (crudo)", 150], ["Patata (cruda)", 200], ["Brócoli", 150], ["Aceite de oliva", 10]],
  },
];
for (const r of recipes) {
  const ingredients = [];
  for (const [n, grams, note] of r.items) ingredients.push({ food_id: await foodId(n), grams, note: note ?? "" });
  const { data: rec, error } = await admin
    .from("recipes")
    .insert({ clinic_id: clinic.id, name: r.name, meal_types: r.meal_types, servings: r.servings, prep_minutes: r.prep_minutes, instructions: r.instructions, tags: r.tags })
    .select("id")
    .single();
  if (error || !rec) throw error;
  await admin.from("recipe_ingredients").insert(ingredients.map((i, idx) => ({ ...i, recipe_id: rec.id, clinic_id: clinic.id, position: idx })));
}

// Paciente con acceso al portal
const patientUserId = await ensureUser(PATIENT_EMAIL);
await admin.from("profiles").insert({ id: patientUserId, clinic_id: clinic.id, role: "patient", full_name: "Lucía Martín Ficticia" });
await admin.from("patients").update({ user_id: patientUserId }).eq("id", portalPatientId!);

console.log("\nDemo lista (datos ficticios):");
console.log(`  Nutricionista: ${NUTRI_EMAIL} / ${DEMO_PASSWORD}`);
console.log(`  Paciente:      ${PATIENT_EMAIL} / ${DEMO_PASSWORD}\n`);
