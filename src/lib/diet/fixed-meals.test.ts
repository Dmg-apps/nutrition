import { describe, expect, it } from "vitest";
import { applyFixedMeals, fixedMealsSchema, parseFixedMeals, type ResolvedFixedMeal, type SkeletonSlot } from "./fixed-meals";
import { buildConstraints, type PlanFood } from "./plan";

const food = (o: Partial<PlanFood> & { name: string }): PlanFood => ({
  id: o.name, category: "otros", kcal: 100, protein_g: 0, carbs_g: 0, sugars_g: 0, fat_g: 0, sat_fat_g: 0, fiber_g: 0,
  salt_g: 0, allergens: [], origin: "vegetal", ...o,
});
const leche = food({ name: "Leche semidesnatada", kcal: 46, allergens: ["leche"], origin: "lacteo" });
const pan = food({ name: "Pan integral", kcal: 250, allergens: ["gluten"] });
const cafe = food({ name: "Café", kcal: 1 });

const skeleton: SkeletonSlot[] = [
  { slot: "desayuno", label: "Desayuno", time: "08:00", kcal: 500, pct: 25 },
  { slot: "comida", label: "Comida", time: "14:00", kcal: 800, pct: 40 },
  { slot: "cena", label: "Cena", time: "21:00", kcal: 700, pct: 35 },
];
const desayuno = (exact: boolean): ResolvedFixedMeal => ({
  slot: "desayuno",
  title: "Café con leche y tostadas",
  exact,
  items: [{ food: cafe, grams: 50 }, { food: leche, grams: 200 }, { food: pan, grams: 60 }],
});
const none = buildConstraints({ diet: "omnivora", allergies: [], intolerances: [], aversions: [] });

describe("comidas fijas", () => {
  it("con cantidades ajustables no cambia el reparto de kcal", () => {
    const r = applyFixedMeals(skeleton, [desayuno(false)], none, 2000);
    expect(r.skeleton).toEqual(skeleton);
    expect(r.fixed.get("desayuno")?.items).toHaveLength(3);
    expect(r.warnings).toEqual([]);
  });

  it("con cantidades exactas reparte la energía restante entre las demás comidas", () => {
    const r = applyFixedMeals(skeleton, [desayuno(true)], none, 2000);
    const kcalDesayuno = Math.round(0.5 + 92 + 150); // café 50 g + leche 200 g + pan 60 g
    expect(r.skeleton[0].kcal).toBe(kcalDesayuno);
    const total = r.skeleton.reduce((a, s) => a + s.kcal, 0);
    expect(Math.abs(total - 2000)).toBeLessThanOrEqual(2);
    expect(r.skeleton[1].kcal / r.skeleton[2].kcal).toBeCloseTo(800 / 700, 1);
  });

  it("quita por seguridad los alimentos con alérgenos de la ficha y avisa", () => {
    const celiaco = buildConstraints({ diet: "omnivora", allergies: ["gluten"], intolerances: [], aversions: [] });
    const r = applyFixedMeals(skeleton, [desayuno(false)], celiaco, 2000);
    expect(r.fixed.get("desayuno")?.items.map((i) => i.food.name)).toEqual(["Café", "Leche semidesnatada"]);
    expect(r.warnings[0]).toMatch(/Pan integral/);
  });

  it("avisa si la comida fija no entra en el número de comidas del plan", () => {
    const r = applyFixedMeals(skeleton, [{ ...desayuno(false), slot: "merienda" }], none, 2000);
    expect(r.fixed.size).toBe(0);
    expect(r.warnings[0]).toMatch(/merienda/);
  });

  it("valida una sola comida fija por momento del día y descarta datos corruptos", () => {
    const m = { slot: "desayuno", title: "A", exact: false, items: [{ food_id: "8d0d2a4e-6a43-4a4f-9b1e-1f2a3b4c5d6e", name: "Pan", grams: 60 }] };
    expect(fixedMealsSchema.safeParse([m, m]).success).toBe(false);
    expect(fixedMealsSchema.safeParse([m]).success).toBe(true);
    expect(parseFixedMeals([m, { slot: "otro" }, null])).toHaveLength(1);
  });
});
