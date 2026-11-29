/**
 * Interpretación determinista de valores y rangos de laboratorio.
 * El estado bajo/normal/alto lo decide este código, nunca la IA.
 */

/** Número desde texto de laboratorio ("5,9", "1.234,5", "<0,5" → 0.5). */
export function parseLabNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  let s = raw.trim().replace(/\s/g, "").replace(/^[<>≤≥=]+/, "");
  if (!s) return null;
  // Separadores: si hay coma y punto, el último es el decimal.
  if (s.includes(",") && s.includes(".")) {
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else {
    s = s.replace(",", ".");
  }
  const m = /^-?\d+(\.\d+)?/.exec(s);
  return m ? Number(m[0]) : null;
}

export interface ParsedRange {
  low: number | null;
  high: number | null;
}

/** Rango de referencia: "70 - 100", "70–100", "< 200", "> 45", "≤ 5,6", "hasta 150". */
export function parseRange(raw: string | null | undefined): ParsedRange {
  if (!raw) return { low: null, high: null };
  const s = raw.trim().toLowerCase();
  const between = /(-?\d+(?:[.,]\d+)?)\s*(?:-|–|—|a|hasta)\s*(-?\d+(?:[.,]\d+)?)/.exec(s);
  if (between && !/^[<>≤≥]/.test(s)) {
    return { low: parseLabNumber(between[1]), high: parseLabNumber(between[2]) };
  }
  if (/^(<|≤|menor|inferior|hasta)/.test(s)) return { low: null, high: parseLabNumber(s.replace(/^[^\d-]+/, "")) };
  if (/^(>|≥|mayor|superior)/.test(s)) return { low: parseLabNumber(s.replace(/^[^\d-]+/, "")), high: null };
  return { low: null, high: null };
}

export type LabStatus = "bajo" | "normal" | "alto" | "sin_rango";

export function labStatus(value: number | null, low: number | null, high: number | null): LabStatus {
  if (value === null || (low === null && high === null)) return "sin_rango";
  if (low !== null && value < low) return "bajo";
  if (high !== null && value > high) return "alto";
  return "normal";
}

export const LAB_STATUS_LABEL: Record<LabStatus, string> = {
  bajo: "Bajo",
  normal: "En rango",
  alto: "Alto",
  sin_rango: "Sin rango",
};
