import { describe, expect, it } from "vitest";
import {
  parseOtherAllergies,
  unsafeFoodsIn,
  substituteFood,
  titleMissingFoods,
  titleFromItems,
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
    expect(exclusionReason(foods[5], c)).toBe("no le gusta: coliflor");
    expect(exclusionReason(foods[3], c)).toBe("no le gusta: salmon");
  });

  it("entiende sinónimos, grupos, plurales y frases del paciente", () => {
    const c = buildConstraints({
      diet: "omnivora", allergies: [], intolerances: [], aversions: [],
      declared: { allergies: [], intolerances: [], dislikes: ["No me gusta el cacao", "tomates", "pescado", "legumbres"] },
    });
    expect(exclusionReason(f({ name: "Cacao puro en polvo" }), c)).toBe("no le gusta: cacao");
    expect(exclusionReason(f({ name: "Chocolate negro 70-85 %" }), c)).toBe("no le gusta: cacao");
    expect(exclusionReason(f({ name: "Tomate frito / salsa de tomate" }), c)).toBe("no le gusta: tomates");
    expect(exclusionReason(f({ name: "Merluza (cruda)", origin: "pescado" }), c)).toBe("no le gusta: pescado");
    expect(exclusionReason(f({ name: "Garbanzos (cocidos)", category: "legumbres" }), c)).toBe("no le gusta: legumbres");
    expect(exclusionReason(f({ name: "Manzana" }), c)).toBeNull();
    // Palabra completa: «pan» no excluye la panceta.
    const pan = buildConstraints({ diet: "omnivora", allergies: [], intolerances: [], aversions: ["pan"] });
    expect(exclusionReason(f({ name: "Panceta / bacon" }), pan)).toBeNull();
    expect(exclusionReason(f({ name: "Pan de centeno" }), pan)).toBe("no le gusta: pan");
  });

  it("los gustos avisan pero no cuentan como problema de seguridad", () => {
    const c = buildConstraints({ diet: "omnivora", allergies: [], intolerances: [], aversions: ["cacao"] });
    const plan = [f({ name: "Cacao puro en polvo" })];
    expect(unsafeFoodsIn(plan, c)).toEqual([]);
    expect(unsafeFoodsIn(plan, c, "todo").map((x) => x.reason)).toEqual(["no le gusta: cacao"]);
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

describe("seguridad: alergias escritas a mano y coherencia del título", () => {
  const f = (name: string, category = "verduras", allergens: string[] = []) => ({ id: name, name, category, allergens, origin: "vegetal" as const, kcal: 50, protein_g: 1, carbs_g: 10, fat_g: 0 });
  it("lee «Otras alergias» como texto libre", () => {
    expect(parseOtherAllergies("Kiwi, melocotón y frutos rojos")).toEqual(["kiwi", "melocoton", "frutos rojos"]);
    expect(parseOtherAllergies("Alergia al kiwi. Ninguna más")).toEqual(["kiwi"]);
    expect(parseOtherAllergies("")).toEqual([]);
  });
  it("excluye por nombre lo escrito en «Otras alergias», también lo que declara el paciente", () => {
    const c = buildConstraints({ diet: "omnivora", allergies: ["soja"], intolerances: [], aversions: [], allergiesOther: "Kiwi" });
    expect(exclusionReason(f("Kiwi", "frutas"), c)).toBe("alergia: kiwi");
    expect(exclusionReason(f("Tofu firme", "proteina_vegetal", ["soja"]), c)).toBe("alérgeno: soja");
    expect(exclusionReason(f("Manzana", "frutas"), c)).toBeNull();
    const d = buildConstraints({ diet: "omnivora", allergies: [], intolerances: [], aversions: [], declared: { allergies: [], intolerances: [], dislikes: [], allergiesOther: "melocotón" } });
    expect(exclusionReason(f("Melocotón", "frutas"), d)).toBe("alergia: melocoton");
  });
  it("detecta alimentos no aptos en un plan ya hecho (sin contar los simples gustos)", () => {
    const c = buildConstraints({ diet: "omnivora", allergies: ["soja"], intolerances: [], aversions: ["brocoli"], allergiesOther: "kiwi" });
    const r = unsafeFoodsIn([f("Kiwi", "frutas"), f("Kiwi", "frutas"), f("Tofu firme", "proteina_vegetal", ["soja"]), f("Brócoli"), f("Manzana", "frutas")], c);
    expect(r.map((x) => x.food.name)).toEqual(["Kiwi", "Tofu firme"]);
  });
  it("encuentra en el título alimentos que no están en la comida", () => {
    const catalog = [f("Tofu firme"), f("Quinoa (cruda)"), f("Calabacín"), f("Yogur natural", "lacteos"), f("Plátano", "frutas"), f("Lentejas (crudas)", "legumbres"), f("Arroz blanco (crudo)", "cereales"), f("Huevo", "huevos")];
    const items = [f("Quinoa (cruda)"), f("Calabacín")].map((food) => ({ food }));
    expect(titleMissingFoods("Quinoa salteada con verduras y tofu", items, catalog)).toEqual(["tofu"]);
    expect(titleMissingFoods("Yogur vegetal con frutos secos y plátano", [{ food: f("Plátano", "frutas") }], catalog)).toEqual(["yogur"]);
    expect(titleMissingFoods("Lentejas estofadas con verduras y arroz", [f("Lentejas (crudas)"), f("Arroz blanco (crudo)")].map((food) => ({ food })), catalog)).toEqual([]);
    expect(titleMissingFoods("Tortilla de huevos", [{ food: f("Huevo", "huevos") }], catalog)).toEqual([]);
  });
  it("rehace el título con los ingredientes reales", () => {
    const items = [
      { food: { ...f("Quinoa (cruda)", "cereales"), kcal: 368 }, grams: 120 },
      { food: { ...f("Calabacín"), kcal: 17 }, grams: 180 },
      { food: { ...f("Pimiento rojo"), kcal: 31 }, grams: 120 },
      { food: f("Aceite de oliva", "grasas"), grams: 15 },
      { food: f("Fresas", "frutas"), grams: 180 },
    ];
    expect(titleFromItems(items, "Cena")).toBe("Quinoa con pimiento rojo y calabacín");
    expect(titleFromItems([{ food: { ...f("Plátano", "frutas"), kcal: 89 }, grams: 110 }, { food: { ...f("Almendras", "frutos_secos"), kcal: 579 }, grams: 30 }], "Merienda")).toBe("Almendras con plátano");
  });
});

describe("sustitución automática", () => {
  it("cambia un alimento que no le gusta por otro parecido de la misma categoría", () => {
    const c = buildConstraints({ diet: "omnivora", allergies: [], intolerances: [], aversions: ["cacao"] });
    const cacao = f({ name: "Cacao puro en polvo", category: "azucares", kcal: 228, protein_g: 20, carbs_g: 10, fat_g: 14 });
    const catalog = [
      cacao,
      f({ name: "Chocolate negro 70-85 %", category: "azucares", kcal: 600, protein_g: 8, carbs_g: 30, fat_g: 43 }),
      f({ name: "Crema de almendras", category: "frutos_secos", kcal: 614, protein_g: 21, carbs_g: 10, fat_g: 55 }),
      f({ name: "Miel", category: "azucares", kcal: 304, carbs_g: 82 }),
      f({ name: "Azúcar", category: "azucares", kcal: 387, carbs_g: 100 }),
    ];
    const r = substituteFood(cacao, 10, catalog, c);
    expect(r?.food.name).toBe("Miel");
    expect(r?.grams).toBe(8);
    expect(substituteFood(cacao, 10, [cacao], c)).toBeNull();
  });
});
