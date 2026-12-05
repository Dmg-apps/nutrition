import { describe, expect, it } from "vitest";
import { scaleShoppingList, shoppingList } from "@/lib/diet/plan";
import { formatQty, formatShoppingQty, fromDisplayQty, qtyText, toDisplayQty } from "./units";

const leche = { unit: "ml", density_g_ml: 1.03 };
const aceite = { unit: "ml", density_g_ml: 0.915 };
const avena = { unit: "g", density_g_ml: 1 };

describe("unidades", () => {
  it("muestra los líquidos en ml usando su densidad", () => {
    expect(formatQty(206, leche)).toBe("200 ml");
    expect(formatQty(10, aceite)).toBe("11 ml");
    expect(formatQty(80, avena)).toBe("80 g");
    expect(formatQty(80, {})).toBe("80 g");
  });

  it("convierte ida y vuelta sin perder la cantidad", () => {
    expect(fromDisplayQty(toDisplayQty(206, leche), leche)).toBeCloseTo(206);
    expect(qtyText(206, leche)).toBe("200");
    expect(fromDisplayQty(250, leche)).toBeCloseTo(257.5);
  });

  it("lista de la compra en L para líquidos y kg para sólidos", () => {
    expect(formatShoppingQty(1545, leche)).toBe("1,5 l");
    expect(formatShoppingQty(1250, avena)).toBe("1,3 kg");
    expect(formatShoppingQty(500, leche)).toBe("485 ml");
  });

  it("escala la lista de un plan de 7 días a un mes", () => {
    const rows = shoppingList([{ food: { id: "a", name: "Avena", category: "cereales", ...avena }, grams: 560 }]);
    expect(scaleShoppingList(rows, 7, 30)[0].grams).toBe(2400);
    expect(scaleShoppingList(rows, 7, 7)[0].grams).toBe(560);
  });
});
