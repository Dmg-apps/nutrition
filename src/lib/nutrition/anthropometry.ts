/**
 * Cálculos antropométricos deterministas. Funciones puras, sin dependencias.
 */

/** Edad en años cumplidos en la fecha `at` (por defecto, hoy). */
export function ageInYears(birthDate: Date | string, at: Date = new Date()): number {
  const birth = typeof birthDate === "string" ? parseIsoDate(birthDate) : birthDate;
  let age = at.getFullYear() - birth.getFullYear();
  const monthDiff = at.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && at.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age;
}

/** Parsea 'YYYY-MM-DD' como fecha local (evita desfases por zona horaria). */
export function parseIsoDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) throw new Error(`Fecha no válida: ${value}`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** IMC = peso (kg) / altura (m)². Redondeado a 1 decimal. */
export function bmi(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) throw new Error("Peso y altura deben ser positivos");
  const h = heightCm / 100;
  return round1(weightKg / (h * h));
}

export type BmiCategory =
  | "bajo_peso"
  | "normopeso"
  | "sobrepeso"
  | "obesidad_1"
  | "obesidad_2"
  | "obesidad_3";

/** Clasificación OMS del IMC para adultos (≥ 18 años). */
export function bmiCategory(value: number): BmiCategory {
  if (value < 18.5) return "bajo_peso";
  if (value < 25) return "normopeso";
  if (value < 30) return "sobrepeso";
  if (value < 35) return "obesidad_1";
  if (value < 40) return "obesidad_2";
  return "obesidad_3";
}

export const BMI_CATEGORY_LABEL: Record<BmiCategory, string> = {
  bajo_peso: "Bajo peso",
  normopeso: "Normopeso",
  sobrepeso: "Sobrepeso",
  obesidad_1: "Obesidad grado I",
  obesidad_2: "Obesidad grado II",
  obesidad_3: "Obesidad grado III",
};

/** Índice cintura-cadera. */
export function waistHipRatio(waistCm: number, hipCm: number): number {
  if (waistCm <= 0 || hipCm <= 0) throw new Error("Perímetros deben ser positivos");
  return Math.round((waistCm / hipCm) * 100) / 100;
}

/**
 * Riesgo cardiometabólico por perímetro de cintura (umbrales OMS/IDF para
 * población europea): elevado ≥ 80 cm (mujer) / ≥ 94 cm (hombre);
 * muy elevado ≥ 88 / ≥ 102 cm.
 */
export function waistRisk(sex: "female" | "male", waistCm: number): "bajo" | "elevado" | "muy_elevado" {
  const [high, veryHigh] = sex === "female" ? [80, 88] : [94, 102];
  if (waistCm >= veryHigh) return "muy_elevado";
  if (waistCm >= high) return "elevado";
  return "bajo";
}

/** Masa libre de grasa a partir del % de grasa corporal. */
export function leanBodyMassKg(weightKg: number, bodyFatPct: number): number {
  if (bodyFatPct < 0 || bodyFatPct >= 100) throw new Error("% de grasa fuera de rango");
  return round1(weightKg * (1 - bodyFatPct / 100));
}

/** Peso de referencia con IMC 22 (usado para calcular el peso ajustado). */
export function referenceIdealWeightKg(heightCm: number): number {
  const h = heightCm / 100;
  return round1(22 * h * h);
}

/**
 * Peso ajustado = peso ideal + 0,25 × (peso real − peso ideal).
 * Se usa para pautar proteína en personas con IMC ≥ 30, para no
 * sobreestimar requerimientos con el peso total.
 */
export function adjustedBodyWeightKg(weightKg: number, heightCm: number, factor = 0.25): number {
  const ideal = referenceIdealWeightKg(heightCm);
  if (weightKg <= ideal) return round1(weightKg);
  return round1(ideal + factor * (weightKg - ideal));
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
