/**
 * Unidades de medida. La composición de los alimentos es por 100 g y las
 * cantidades se guardan siempre en gramos; los líquidos se MUESTRAN en ml / L
 * convirtiendo con su densidad (g/ml).
 */
export interface Measurable {
  unit?: string | null;
  density_g_ml?: number | string | null;
}

export const isLiquid = (f: Measurable | null | undefined) => f?.unit === "ml";
const density = (f: Measurable) => {
  const d = Number(f.density_g_ml);
  return d > 0 ? d : 1;
};

export const unitLabel = (f: Measurable | null | undefined) => (isLiquid(f) ? "ml" : "g");

/** Gramos → cantidad en la unidad del alimento (g o ml). */
export function toDisplayQty(grams: number, f: Measurable): number {
  return isLiquid(f) ? grams / density(f) : grams;
}

/** Cantidad en la unidad del alimento (g o ml) → gramos. */
export function fromDisplayQty(qty: number, f: Measurable): number {
  return isLiquid(f) ? qty * density(f) : qty;
}

/** Redondeo legible: ml a múltiplos de 5 a partir de 20 ml; gramos a 1 decimal si < 10. */
function roundQty(q: number, liquid: boolean): number {
  if (liquid) return q >= 20 ? Math.round(q / 5) * 5 : Math.round(q);
  return q < 10 ? Math.round(q * 10) / 10 : Math.round(q);
}

/** "80 g" · "230 ml" */
export function formatQty(grams: number, f: Measurable): string {
  const liquid = isLiquid(f);
  return `${roundQty(toDisplayQty(grams, f), liquid).toLocaleString("es-ES")} ${liquid ? "ml" : "g"}`;
}

/** Para la lista de la compra: ≥ 1000 → kg / L con un decimal. */
export function formatShoppingQty(grams: number, f: Measurable = {}): string {
  const liquid = isLiquid(f);
  const q = toDisplayQty(grams, f);
  if (q >= 1000) return `${(Math.round(q / 100) / 10).toLocaleString("es-ES")} ${liquid ? "L" : "kg"}`;
  return `${Math.round(q).toLocaleString("es-ES")} ${liquid ? "ml" : "g"}`;
}

/** Gramos guardados → texto editable en la unidad del alimento (1 decimal). */
export function qtyText(grams: number, f: Measurable): string {
  const q = toDisplayQty(grams, f);
  // ml en números enteros (evita «10,1 ml» por el redondeo de la densidad).
  return String(isLiquid(f) && q >= 5 ? Math.round(q) : Math.round(q * 10) / 10);
}
