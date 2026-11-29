import { describe, expect, it } from "vitest";
import { clinicalVisibility } from "./clinical-visibility";
import { patientFormDataToObject, patientSchema } from "./schema";

function fd(entries: Array<[string, string]>) {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

const baseEntries: Array<[string, string]> = [
  ["first_name", "Lucía"],
  ["last_name", "Ficticia"],
  ["birth_date", "1990-04-12"],
  ["sex", "female"],
  ["activity_level", "moderate"],
  ["diet_type", "omnivora"],
];

describe("visibilidad clínica condicional", () => {
  it("mujer joven: ciclo y embarazo, sin menopausia", () => {
    const v = clinicalVisibility({ sex: "female", age: 30, showAll: false });
    expect(v.female.menstrualCycle).toBe(true);
    expect(v.female.pregnancyLactation).toBe(true);
    expect(v.female.menopause).toBe(false);
    expect(v.male.section).toBe(false);
  });
  it("mujer de 52: menopausia y salud ósea", () => {
    const v = clinicalVisibility({ sex: "female", age: 52, showAll: false });
    expect(v.female.menopause).toBe(true);
    expect(v.female.boneHealth).toBe(true);
  });
  it("hombre: próstata solo desde 45 salvo 'mostrar todo'", () => {
    expect(clinicalVisibility({ sex: "male", age: 40, showAll: false }).male.prostate).toBe(false);
    expect(clinicalVisibility({ sex: "male", age: 47, showAll: false }).male.prostate).toBe(true);
    expect(clinicalVisibility({ sex: "male", age: 30, showAll: true }).male.prostate).toBe(true);
  });
});

describe("validación de la ficha", () => {
  it("acepta una ficha mínima y limpia bloques no aplicables", () => {
    const r = patientSchema.safeParse(
      patientFormDataToObject(fd([...baseEntries, ["mh.prostate_status", "hbp"], ["allergies", "gluten"], ["allergies", "huevo"]])),
    );
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.allergies).toEqual(["gluten", "huevo"]);
    expect(r.data.male_health).toEqual({});
    expect(r.data.fasting_hours).toBeNull();
  });

  it("separa aversiones por comas o saltos de línea", () => {
    const r = patientSchema.parse(patientFormDataToObject(fd([...baseEntries, ["aversions", "brócoli, hígado\ncoliflor"]])));
    expect(r.aversions).toEqual(["brócoli", "hígado", "coliflor"]);
  });

  it("exige coherencia entre ventana y horas de ayuno", () => {
    const bad = patientSchema.safeParse(
      patientFormDataToObject(
        fd([
          ...baseEntries,
          ["fasting_enabled", "on"],
          ["fasting_hours", "16"],
          ["eating_window_start", "12:00"],
          ["eating_window_end", "21:00"],
          ["fasting_meals", "3"],
        ]),
      ),
    );
    expect(bad.success).toBe(false);
    const ok = patientSchema.safeParse(
      patientFormDataToObject(
        fd([
          ...baseEntries,
          ["fasting_enabled", "on"],
          ["fasting_hours", "16"],
          ["eating_window_start", "12:00"],
          ["eating_window_end", "20:00"],
          ["fasting_meals", "3"],
        ]),
      ),
    );
    expect(ok.success).toBe(true);
  });

  it("exige semana de gestación si hay embarazo", () => {
    const r = patientSchema.safeParse(patientFormDataToObject(fd([...baseEntries, ["fh.pregnant", "on"]])));
    expect(r.success).toBe(false);
    const ok = patientSchema.safeParse(
      patientFormDataToObject(fd([...baseEntries, ["fh.pregnant", "on"], ["fh.pregnancy_week", "20"]])),
    );
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.female_health).toMatchObject({ pregnant: true, pregnancy_week: 20 });
  });

  it("rechaza fechas futuras, alérgenos desconocidos y 'otra' sin descripción", () => {
    expect(patientSchema.safeParse(patientFormDataToObject(fd([...baseEntries.slice(0, 2), ["birth_date", "2999-01-01"], ...baseEntries.slice(3)]))).success).toBe(false);
    expect(patientSchema.safeParse(patientFormDataToObject(fd([...baseEntries, ["allergies", "kriptonita"]]))).success).toBe(false);
    expect(
      patientSchema.safeParse(patientFormDataToObject(fd([...baseEntries.slice(0, 5), ["diet_type", "otra"]]))).success,
    ).toBe(false);
  });

  it("acepta coma decimal en números", () => {
    const r = patientSchema.parse(patientFormDataToObject(fd([...baseEntries, ["hydration_liters", "1,5"]])));
    expect(r.hydration_liters).toBe(1.5);
  });
});
