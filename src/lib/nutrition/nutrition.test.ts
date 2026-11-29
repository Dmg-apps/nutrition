import { describe, expect, it } from "vitest";
import {
  adjustedBodyWeightKg,
  ageInYears,
  bmi,
  bmiCategory,
  leanBodyMassKg,
  waistHipRatio,
  waistRisk,
} from "./anthropometry";
import {
  athleteCarbRangeGPerKg,
  bmrHarrisBenedict,
  bmrKatchMcArdle,
  bmrMifflinStJeor,
  calculateRequirements,
  pregnancyExtras,
  trimester,
  UnsupportedPatientError,
} from "./requirements";
import {
  eatingHours,
  isWithinWindow,
  mealPlanSkeleton,
  MEAL_DISTRIBUTION,
  suggestMealTimes,
  windowEndFromFasting,
} from "./schedule";
import type { RequirementsInput } from "./types";

describe("antropometría", () => {
  it("calcula la edad respetando el cumpleaños", () => {
    expect(ageInYears("1990-06-15", new Date(2026, 5, 14))).toBe(35);
    expect(ageInYears("1990-06-15", new Date(2026, 5, 15))).toBe(36);
  });

  it("calcula el IMC y su categoría OMS", () => {
    expect(bmi(70, 175)).toBe(22.9);
    expect(bmiCategory(18.4)).toBe("bajo_peso");
    expect(bmiCategory(24.9)).toBe("normopeso");
    expect(bmiCategory(25)).toBe("sobrepeso");
    expect(bmiCategory(30)).toBe("obesidad_1");
    expect(bmiCategory(41)).toBe("obesidad_3");
  });

  it("rechaza valores no positivos", () => {
    expect(() => bmi(0, 170)).toThrow();
  });

  it("calcula índice cintura-cadera, riesgo por cintura y masa magra", () => {
    expect(waistHipRatio(80, 100)).toBe(0.8);
    expect(waistRisk("female", 79)).toBe("bajo");
    expect(waistRisk("female", 85)).toBe("elevado");
    expect(waistRisk("male", 102)).toBe("muy_elevado");
    expect(leanBodyMassKg(80, 25)).toBe(60);
  });

  it("peso ajustado = ideal(IMC 22) + 0,25 × exceso", () => {
    // 170 cm → ideal 63,6 kg; 110 kg → 63,6 + 0,25 × 46,4 = 75,2
    expect(adjustedBodyWeightKg(110, 170)).toBe(75.2);
    expect(adjustedBodyWeightKg(60, 170)).toBe(60);
  });
});

describe("metabolismo basal", () => {
  it("Mifflin-St Jeor", () => {
    // Hombre 30 a, 80 kg, 180 cm: 800 + 1125 - 150 + 5 = 1780
    expect(bmrMifflinStJeor("male", 80, 180, 30)).toBe(1780);
    // Mujer 30 a, 60 kg, 165 cm: 600 + 1031,25 - 150 - 161 = 1320,25
    expect(bmrMifflinStJeor("female", 60, 165, 30)).toBeCloseTo(1320.25, 2);
  });

  it("Harris-Benedict revisada", () => {
    expect(bmrHarrisBenedict("male", 80, 180, 30)).toBeCloseTo(1853.632, 2);
    expect(bmrHarrisBenedict("female", 60, 165, 30)).toBeCloseTo(1383.683, 2);
  });

  it("Katch-McArdle", () => {
    expect(bmrKatchMcArdle(60)).toBe(1666);
  });
});

describe("embarazo y lactancia", () => {
  it("trimestres", () => {
    expect(trimester(13)).toBe(1);
    expect(trimester(14)).toBe(2);
    expect(trimester(28)).toBe(3);
  });

  it("suplementos EFSA", () => {
    expect(pregnancyExtras({ kind: "pregnant", week: 10 })).toEqual({ kcal: 70, proteinG: 1, waterL: 0.3 });
    expect(pregnancyExtras({ kind: "pregnant", week: 20 })).toEqual({ kcal: 260, proteinG: 9, waterL: 0.3 });
    expect(pregnancyExtras({ kind: "pregnant", week: 32 })).toEqual({ kcal: 500, proteinG: 28, waterL: 0.3 });
    expect(pregnancyExtras({ kind: "lactating", monthsPostpartum: 3 })).toEqual({ kcal: 500, proteinG: 19, waterL: 0.7 });
    expect(pregnancyExtras({ kind: "lactating", monthsPostpartum: 9 }).proteinG).toBe(13);
  });
});

const base: RequirementsInput = {
  sex: "male",
  ageYears: 30,
  weightKg: 80,
  heightCm: 180,
  activityLevel: "moderate",
  formula: "mifflin_st_jeor",
  goal: "mantenimiento",
  pregnancy: { kind: "none" },
};

describe("requerimientos", () => {
  it("caso base de mantenimiento", () => {
    const r = calculateRequirements(base);
    expect(r.bmrKcal).toBe(1780);
    expect(r.tdeeKcal).toBe(2759); // 1780 × 1,55
    expect(r.targetKcal).toBe(2759);
    expect(r.proteinG).toBe(80); // 1,0 g/kg
    expect(r.fatG).toBe(92); // 30 % de 2759 / 9 = 91,97
    // (2759 - 320 - 828) / 4 = 402,75 → 403
    expect(r.carbsG).toBe(403);
    expect(r.fiberG).toBe(39); // 14 g/1000 kcal
    expect(r.waterL).toBe(2.5);
    expect(r.warnings).toEqual([]);
    // La energía de los macros cuadra con el objetivo (± redondeo)
    expect(Math.abs(r.proteinG * 4 + r.fatG * 9 + r.carbsG * 4 - r.targetKcal)).toBeLessThanOrEqual(10);
  });

  it("aplica déficit para pérdida de grasa y sube la proteína", () => {
    const r = calculateRequirements({ ...base, goal: "perdida_grasa" });
    expect(r.goalAdjustmentPct).toBe(-15);
    expect(r.targetKcal).toBe(Math.round(2759 * 0.85));
    expect(r.proteinG).toBe(128); // 1,6 × 80
  });

  it("no aplica déficit en embarazo y suma kcal y proteína del trimestre", () => {
    const r = calculateRequirements({
      ...base,
      sex: "female",
      weightKg: 62,
      heightCm: 165,
      goal: "perdida_grasa",
      pregnancy: { kind: "pregnant", week: 30 },
    });
    expect(r.goalAdjustmentPct).toBe(0);
    expect(r.extraKcal).toBe(500);
    expect(r.targetKcal).toBe(r.tdeeKcal + 500);
    expect(r.proteinG).toBe(Math.round(1.6 * 62 + 28));
    expect(r.waterL).toBe(2.3);
    expect(r.warnings.some((w) => w.includes("déficit"))).toBe(true);
  });

  it("rechaza embarazo en sexo masculino y semanas imposibles", () => {
    expect(() => calculateRequirements({ ...base, pregnancy: { kind: "pregnant", week: 10 } })).toThrow();
    expect(() =>
      calculateRequirements({ ...base, sex: "female", pregnancy: { kind: "pregnant", week: 50 } }),
    ).toThrow();
  });

  it("bloquea menores de 18 años", () => {
    expect(() => calculateRequirements({ ...base, ageYears: 15 })).toThrow(UnsupportedPatientError);
  });

  it("Katch-McArdle sin % grasa cae a Mifflin con aviso", () => {
    const r = calculateRequirements({ ...base, formula: "katch_mcardle" });
    expect(r.formulaUsed).toBe("mifflin_st_jeor");
    expect(r.warnings.length).toBe(1);
    const k = calculateRequirements({ ...base, formula: "katch_mcardle", bodyFatPct: 20 });
    expect(k.bmrKcal).toBe(Math.round(370 + 21.6 * 64));
  });

  it("usa peso ajustado para la proteína con IMC ≥ 30", () => {
    const r = calculateRequirements({ ...base, weightKg: 110, heightCm: 170, goal: "perdida_grasa" });
    expect(r.referenceWeightKind).toBe("ajustado");
    expect(r.referenceWeightKg).toBe(75.2);
    expect(r.proteinG).toBe(Math.round(1.6 * 75.2));
  });

  it("deportista: proteína mínima 1,6 g/kg y control de hidratos por volumen", () => {
    const r = calculateRequirements({ ...base, athlete: { trainingHoursPerWeek: 12 } });
    expect(r.proteinGPerKg).toBe(1.6);
    expect(athleteCarbRangeGPerKg(12)).toEqual([6, 10]);
    // 2759 kcal → hidratos ≈ 4,4 g/kg < 6 g/kg → aviso
    expect(r.warnings.some((w) => w.includes("g/kg"))).toBe(true);
  });

  it("mayores de 65: proteína mínima 1,2 g/kg", () => {
    const r = calculateRequirements({ ...base, ageYears: 70 });
    expect(r.proteinGPerKg).toBe(1.2);
  });

  it("cetogénica fija hidratos y avisa en embarazo", () => {
    const r = calculateRequirements({ ...base, ketogenic: true });
    expect(r.carbsG).toBe(30);
    expect(r.fatPct).toBeGreaterThan(60);
    const p = calculateRequirements({
      ...base,
      sex: "female",
      weightKg: 60,
      heightCm: 165,
      ketogenic: true,
      pregnancy: { kind: "pregnant", week: 8 },
    });
    expect(p.warnings.some((w) => w.includes("cetogénica"))).toBe(true);
  });

  it("respeta las sobrescrituras del profesional y avisa si baja del basal", () => {
    const r = calculateRequirements({ ...base, overrides: { targetKcal: 1500, proteinGPerKg: 2, fatPct: 25 } });
    expect(r.targetKcal).toBe(1500);
    expect(r.proteinG).toBe(160);
    expect(r.warnings.some((w) => w.includes("metabolismo basal"))).toBe(true);
  });
});

describe("ventana de alimentación y horarios", () => {
  it("calcula horas de alimentación, incluso cruzando medianoche", () => {
    expect(eatingHours("12:00", "20:00")).toBe(8);
    expect(eatingHours("20:00", "02:00")).toBe(6);
    expect(windowEndFromFasting("12:00", 16)).toBe("20:00");
    expect(windowEndFromFasting("10:30", 18)).toBe("16:30");
  });

  it("comprueba si una hora está dentro de la ventana", () => {
    expect(isWithinWindow("13:00", "12:00", "20:00")).toBe(true);
    expect(isWithinWindow("21:00", "12:00", "20:00")).toBe(false);
    expect(isWithinWindow("01:00", "20:00", "02:00")).toBe(true);
  });

  it("todas las comidas sugeridas caen dentro de la ventana", () => {
    for (const [start, end] of [
      ["12:00", "20:00"],
      ["08:00", "14:00"],
      ["10:00", "14:00"],
      ["19:00", "01:00"],
    ]) {
      for (let n = 1; n <= 6; n++) {
        const times = suggestMealTimes(start, end, n);
        expect(times).toHaveLength(n);
        for (const t of times) expect(isWithinWindow(t, start, end)).toBe(true);
      }
    }
    expect(suggestMealTimes("12:00", "20:00", 3)).toEqual(["12:00", "15:45", "19:30"]);
  });

  it("los repartos por comida suman 100 % y el esqueleto suma las kcal", () => {
    for (const dist of Object.values(MEAL_DISTRIBUTION)) {
      expect(dist.reduce((acc, [, pct]) => acc + pct, 0)).toBe(100);
    }
    const plan = mealPlanSkeleton(2000, 5, { start: "08:00", end: "21:00" });
    expect(plan.reduce((a, m) => a + m.kcal, 0)).toBe(2000);
    expect(plan[0].label).toBe("Desayuno");
  });
});
