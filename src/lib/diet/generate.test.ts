import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const chatJson = vi.fn();
vi.mock("@/lib/ai/gemini", () => ({ chatJson: (...a: unknown[]) => chatJson(...a) }));

import { calculateRequirements } from "@/lib/nutrition/requirements";
import { emptyPlan, generateWithAi, type GenerationParams } from "./generate";
import { buildConstraints, type PlanFood } from "./plan";

const food = (o: Partial<PlanFood> & { name: string }): PlanFood => ({
  id: o.name, category: "otros", kcal: 100, protein_g: 0, carbs_g: 0, sugars_g: 0, fat_g: 0, sat_fat_g: 0, fiber_g: 0,
  salt_g: 0, allergens: [], origin: "vegetal", ...o,
});
const leche = food({ name: "Leche", kcal: 46, protein_g: 3.4, carbs_g: 4.8, fat_g: 1.6, origin: "lacteo", category: "lacteos" });
const pan = food({ name: "Pan", kcal: 250, protein_g: 9, carbs_g: 45, fat_g: 3.5, category: "cereales" });
const pollo = food({ name: "Pollo", kcal: 120, protein_g: 23, fat_g: 2.6, origin: "carne", category: "carnes" });
const arroz = food({ name: "Arroz", kcal: 360, protein_g: 7, carbs_g: 78, fat_g: 0.6, category: "cereales" });
const aceite = food({ name: "Aceite", kcal: 884, fat_g: 100, category: "grasas" });

const req = calculateRequirements({
  sex: "female", ageYears: 35, weightKg: 65, heightCm: 165, bodyFatPct: null, activityLevel: "light",
  formula: "mifflin_st_jeor", goal: "mantenimiento", pregnancy: { kind: "none" }, athlete: null, ketogenic: false, overrides: {},
});
const params: GenerationParams = { days: 2, meals: 3, source: "alimentos", budget: "", cookingTime: "", window: { start: "08:00", end: "21:30" }, fasting: false };
const constraints = buildConstraints({ diet: "omnivora", allergies: [], intolerances: [], aversions: [] });
const fixedMeals = [{ slot: "desayuno" as const, title: "Café con leche y tostadas", exact: true, items: [{ food: leche, grams: 200 }, { food: pan, grams: 60 }] }];

describe("generador con comidas fijas", () => {
  it("pone la comida fija todos los días con sus gramos exactos y no se la pide a la IA", async () => {
    chatJson.mockResolvedValueOnce({
      model: "test",
      data: {
        days: [1, 2].map((day) => ({
          day,
          meals: ["comida", "cena"].map((slot) => ({ slot, title: "Pollo con arroz", recipe: "", items: [{ food: "F3", grams: 150 }, { food: "F4", grams: 80 }, { food: "F5", grams: 10 }] })),
        })),
        recommendations: { hidratacion: "", habitos: [], organizacion: [], suplementacion: [], observaciones: "" },
      },
    });
    const r = await generateWithAi({
      profile: { age: 35, sex: "female", stage: "", goals: [], activity: "light", diet: "omnivora", likes: [], medicalNotes: [], athlete: null, labFindings: [] },
      requirements: req,
      params,
      foods: [leche, pan, pollo, arroz, aceite],
      recipes: [],
      constraints,
      fixedMeals,
    });
    const prompt = chatJson.mock.calls[0][0].user as string;
    expect(prompt).toMatch(/COMIDAS FIJAS/);
    expect(prompt).toMatch(/exactamente estos slots: comida, cena\./);
    const desayunos = r.meals.filter((m) => m.slot === "desayuno");
    expect(desayunos).toHaveLength(2);
    for (const d of desayunos) {
      expect(d.title).toBe("Café con leche y tostadas");
      expect(d.items.map((i) => [i.food.name, i.grams])).toEqual([["Leche", 200], ["Pan", 60]]);
    }
    expect(r.meals.filter((m) => m.slot === "comida")[0].items.length).toBeGreaterThan(0);
  });

  it("el plan sin IA también incluye las comidas fijas", () => {
    const { meals } = emptyPlan(req, params, [{ ...fixedMeals[0], exact: false }], constraints);
    const d = meals.filter((m) => m.slot === "desayuno");
    expect(d.every((m) => m.items.length === 2 && m.title === "Café con leche y tostadas")).toBe(true);
    expect(meals.filter((m) => m.slot === "cena").every((m) => m.items.length === 0)).toBe(true);
  });
});

describe("generador: seguridad y títulos", () => {
  it("excluye alergias escritas a mano y no deja títulos con alimentos ausentes", async () => {
    const quinoa = food({ name: "Quinoa (cruda)", kcal: 368, protein_g: 14, carbs_g: 64, fat_g: 6, category: "cereales" });
    const calabacin = food({ name: "Calabacín", kcal: 17, protein_g: 1.2, carbs_g: 3, fat_g: 0.3, category: "verduras" });
    const tofu = food({ name: "Tofu firme", kcal: 144, protein_g: 15, carbs_g: 3, fat_g: 8, allergens: ["soja"], category: "proteina_vegetal" });
    const kiwi = food({ name: "Kiwi", kcal: 61, protein_g: 1, carbs_g: 15, fat_g: 0.5, category: "frutas" });
    const c = buildConstraints({ diet: "vegetariana", allergies: ["soja"], intolerances: [], aversions: [], allergiesOther: "Kiwi" });
    chatJson.mockResolvedValueOnce({
      model: "test",
      data: {
        days: [1, 2].map((day) => ({
          day,
          meals: ["desayuno", "comida", "cena"].map((slot) => ({ slot, title: "Quinoa salteada con calabacín, tofu y kiwi", recipe: "", items: [{ food: "F1", grams: 100 }, { food: "F2", grams: 150 }, { food: "F9", grams: 80 }] })),
        })),
        recommendations: { hidratacion: "", habitos: [], organizacion: [], suplementacion: [], observaciones: "" },
      },
    });
    const r = await generateWithAi({
      profile: { age: 35, sex: "female", stage: "", goals: [], activity: "light", diet: "vegetariana", likes: [], medicalNotes: [], athlete: null, labFindings: [] },
      requirements: req,
      params,
      foods: [quinoa, calabacin, tofu, kiwi],
      recipes: [],
      constraints: c,
    });
    const prompt = chatJson.mock.calls.at(-1)![0].user as string;
    expect(prompt).not.toMatch(/Kiwi|Tofu/);
    const names = r.meals.flatMap((m) => m.items.map((i) => i.food.name));
    expect(names).not.toContain("Kiwi");
    expect(names).not.toContain("Tofu firme");
    for (const m of r.meals) expect(m.title).not.toMatch(/tofu|kiwi/i);
    expect(r.meals[0].title).toBe("Quinoa con calabacín");
    expect(r.warnings.join(" ")).toMatch(/Se cambió el nombre de 6 platos/);
  });
});
