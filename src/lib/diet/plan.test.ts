import { describe, expect, it } from "vitest";
import {
  allowedFoods,
  buildConstraints,
  exclusionReason,
  formatShoppingQty,
  roundGrams,
  scaleMealToTarget,
  shoppingList,
  type PlanFood,
} from "./plan";

const f = (o: Partial<PlanFood> & { name: string }): PlanFood => ({
  id: o.name, category: "otros", kcal: 100, protein_g: 0, carbs_g: 0, sugars_g: 0, fat_g: 0, sat_fat_g: 0, fiber_g: 0,
  salt_g: 0, allergens: [], origin: "vegetal", ...o,
});
const foods = [
  f({ name: "Pan integral", allergens: ["gluten"] }),
  f({ name: "Leche semidesnatada", allergens: ["leche"], origin: "lacteo" }),
  f({ name: "Huevo entero", allergens: ["huevo"], origin: "huevo" }),
  f({ name: "Salmón (crudo)", allergens: ["pescado"], origin: "pescado" }),
  f({ name: "Pechuga de pollo (cruda)", origin: "carne" }),
  f({ name: "Coliflor" }),
  f({ name: "Crema de cacahuete", allergens: ["cacahuete"] }),
  f({ name: "Miel", origin: "miel" }),
  f({ name: "Lentejas (cocidas)" }),
];

describe("filtros de seguridad del generador", () => {
  it("combina alergias de la ficha y las declaradas por el paciente", () => {
    const c = buildConstraints({ diet: "omnivora", allergies: ["gluten"], intolerances: [], aversions: [], declared: { allergies: ["cacahuete"], intolerances: [], dislikes: [] } });
    expect(c.excludedAllergens).toEqual(["cacahuete", "gluten"]);
    const names = allowedFoods(foods, c).map((x) => x.name);
    expect(names).not.toContain("Pan integral");
    expect(names).not.toContain("Crema de cacahuete");
  });

  it("intolerancia a la lactosa excluye alimentos con leche", () => {
    const c = buildConstraints({ diet: "omnivora", allergies: [], intolerances: ["lactosa"], aversions: [] });
    expect(exclusionReason(foods[1], c)).toBe("alérgeno: leche");
  });

  it("respeta el tipo de dieta", () => {
    const vegana = allowedFoods(foods, buildConstraints({ diet: "vegana", allergies: [], intolerances: [], aversions: [] })).map((x) => x.name);
    expect(vegana).toEqual(["Pan integral", "Coliflor", "Crema de cacahuete", "Lentejas (cocidas)"]);
    const pesce = allowedFoods(foods, buildConstraints({ diet: "pescetariana", allergies: [], intolerances: [], aversions: [] })).map((x) => x.name);
    expect(pesce).toContain("Salmón (crudo)");
    expect(pesce).not.toContain("Pechuga de pollo (cruda)");
    const sinGluten = buildConstraints({ diet: "sin_gluten", allergies: [], intolerances: [], aversions: [] });
    expect(exclusionReason(foods[0], sinGluten)).toBe("alérgeno: gluten");
  });

  it("excluye aversiones sin importar tildes ni mayúsculas", () => {
    const c = buildConstraints({ diet: "omnivora", allergies: [], intolerances: [], aversions: ["COLIFLOR"], declared: { allergies: [], intolerances: [], dislikes: ["salmon"] } });
    expect(exclusionReason(foods[5], c)).toBe("aversión: coliflor");
    expect(exclusionReason(foods[3], c)).toBe("aversión: salmon");
  });
});

describe("ajuste de cantidades", () => {
  it("redondea gramos", () => {
    expect(roundGrams(87)).toBe(85);
    expect(roundGrams(2.4)).toBe(2);
    expect(roundGrams(0.2)).toBe(1);
  });

  it("escala una comida hacia su objetivo con límites", () => {
    const items = [{ food: f({ name: "A", kcal: 400 }), grams: 50 }, { food: f({ name: "B", kcal: 100 }), grams: 100 }];
    // actual = 200 + 100 = 300 kcal → objetivo 450 → factor 1,5
    const r = scaleMealToTarget(items, 450);
    expect(r.factor).toBeCloseTo(1.5);
    expect(r.items.map((i) => i.grams)).toEqual([75, 150]);
    expect(scaleMealToTarget(items, 3000).factor).toBe(2);
    expect(scaleMealToTarget(items, 10).factor).toBe(0.5);
  });
});

describe("lista de la compra", () => {
  it("agrupa por alimento y categoría", () => {
    const list = shoppingList([
      { food: { id: "1", name: "Avena", category: "cereales" }, grams: 50 },
      { food: { id: "1", name: "Avena", category: "cereales" }, grams: 50 },
      { food: { id: "2", name: "Arándanos", category: "frutas" }, grams: 80 },
    ]);
    expect(list).toEqual([
      { category: "cereales", foodId: "1", name: "Avena", grams: 100 },
      { category: "frutas", foodId: "2", name: "Arándanos", grams: 80 },
    ]);
    expect(formatShoppingQty(1250)).toBe("1,3 kg");
    expect(formatShoppingQty(80)).toBe("80 g");
  });
});

import { balanceDayMacros, capPortions, dominantMacro, mergeDuplicates } from "./plan";

describe("equilibrio de macronutrientes", () => {
  const pollo = f({ name: "Pollo", kcal: 120, protein_g: 22.5, fat_g: 2.6, category: "carnes" });
  const arroz = f({ name: "Arroz", kcal: 130, protein_g: 2.7, carbs_g: 28, fat_g: 0.3, category: "cereales" });
  const aceite = f({ name: "Aceite", kcal: 884, fat_g: 100, category: "grasas" });
  const lechuga = f({ name: "Lechuga", kcal: 15, protein_g: 1.4, carbs_g: 1.5, fat_g: 0.2, category: "verduras" });

  it("une duplicados y aplica topes de ración", () => {
    const merged = mergeDuplicates([{ food: aceite, grams: 10 }, { food: aceite, grams: 10 }, { food: arroz, grams: 80 }]);
    expect(merged).toHaveLength(2);
    expect(merged[0].grams).toBe(20);
    expect(capPortions(merged)[0].grams).toBe(15);
  });

  it("clasifica por macronutriente dominante", () => {
    expect(dominantMacro(pollo)).toBe("protein");
    expect(dominantMacro(arroz)).toBe("carbs");
    expect(dominantMacro(aceite)).toBe("fat");
    expect(dominantMacro(lechuga)).toBeNull();
  });

  it("acerca el día a los objetivos de P/H/G", () => {
    // Día con exceso de grasa y defecto de hidratos
    const meals = [[{ food: pollo, grams: 150 }, { food: arroz, grams: 120 }, { food: aceite, grams: 20 }, { food: lechuga, grams: 50 }]];
    const targets = { proteinG: 40, carbsG: 50, fatG: 15 };
    const { meals: out, factors } = balanceDayMacros(meals, targets);
    const t = out.flat().reduce(
      (a, i) => ({ p: a.p + (Number(i.food.protein_g) * i.grams) / 100, c: a.c + (Number(i.food.carbs_g) * i.grams) / 100, g: a.g + (Number(i.food.fat_g) * i.grams) / 100 }),
      { p: 0, c: 0, g: 0 },
    );
    expect(factors.fat).toBeLessThan(1);
    expect(factors.carbs).toBeGreaterThan(1);
    expect(Math.abs(t.c - 50) / 50).toBeLessThan(0.1);
    expect(Math.abs(t.g - 15) / 15).toBeLessThan(0.1);
    expect(out[0][3].grams).toBe(50); // la lechuga no se toca
  });
});
