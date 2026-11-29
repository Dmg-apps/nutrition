import { describe, expect, it } from "vitest";
import { deriveDietLabels, divide, energySplit, recipeAllergens, rounded, totalsFor, type FoodComposition } from "./recipes";

const food = (o: Partial<FoodComposition>): FoodComposition => ({
  kcal: 0, protein_g: 0, carbs_g: 0, sugars_g: 0, fat_g: 0, sat_fat_g: 0, fiber_g: 0, salt_g: 0,
  allergens: [], origin: "vegetal", ...o,
});
// Valores SR28 por 100 g
const avena = food({ kcal: 389, protein_g: 16.89, carbs_g: 55.67, fat_g: 6.9, fiber_g: 10.6, allergens: ["gluten"] });
const leche = food({ kcal: 61, protein_g: 3.15, carbs_g: 4.8, fat_g: 3.25, allergens: ["leche"], origin: "lacteo" });
const pollo = food({ kcal: 120, protein_g: 22.5, fat_g: 2.62, salt_g: 0.113, origin: "carne" });
const lentejas = food({ kcal: 352, protein_g: 24.63, carbs_g: 52.65, fat_g: 1.06, fiber_g: 10.7 });
const aceite = food({ kcal: 884, fat_g: 100 });

describe("cálculo de recetas", () => {
  it("suma proporcional a los gramos", () => {
    const t = totalsFor([{ grams: 50, food: avena }, { grams: 200, food: leche }]);
    expect(t.grams).toBe(250);
    expect(t.kcal).toBeCloseTo(194.5 + 122, 5);
    expect(t.protein_g).toBeCloseTo(8.445 + 6.3, 5);
  });

  it("ignora cantidades no positivas y divide por raciones", () => {
    const t = totalsFor([{ grams: 0, food: pollo }, { grams: 300, food: pollo }]);
    expect(t.grams).toBe(300);
    expect(rounded(divide(t, 2)).kcal).toBe(180);
    expect(rounded(divide(t, 0)).kcal).toBe(360);
  });

  it("redondea para mostrar", () => {
    const r = rounded(totalsFor([{ grams: 123, food: lentejas }]));
    expect(r.kcal).toBe(433);
    expect(r.protein_g).toBe(30.3);
  });

  it("reparto energético", () => {
    const s = energySplit(totalsFor([{ grams: 100, food: aceite }]));
    expect(s).toEqual({ protein: 0, carbs: 0, fat: 100 });
    expect(energySplit(totalsFor([]))).toEqual({ protein: 0, carbs: 0, fat: 0 });
  });

  it("alérgenos y etiquetas calculadas", () => {
    const desayuno = [{ grams: 50, food: avena }, { grams: 200, food: leche }];
    expect(recipeAllergens(desayuno)).toEqual(["gluten", "leche"]);
    const labels = deriveDietLabels(desayuno);
    expect(labels).toContain("vegetariana");
    expect(labels).not.toContain("vegana");
    expect(labels).not.toContain("sin_gluten");

    const ensalada = [{ grams: 150, food: lentejas }, { grams: 10, food: aceite }];
    expect(deriveDietLabels(ensalada)).toEqual(expect.arrayContaining(["vegana", "vegetariana", "sin_gluten", "alta_proteina", "alta_fibra"]));

    const pechuga = [{ grams: 150, food: pollo }];
    expect(deriveDietLabels(pechuga)).not.toContain("pescetariana");
    expect(deriveDietLabels(pechuga)).toContain("alta_proteina");
    expect(deriveDietLabels([])).toEqual([]);
  });
});
