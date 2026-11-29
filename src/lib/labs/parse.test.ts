import { describe, expect, it } from "vitest";
import { labStatus, parseLabNumber, parseRange } from "./parse";

describe("valores de laboratorio", () => {
  it("lee números con coma, punto y símbolos", () => {
    expect(parseLabNumber("5,9")).toBe(5.9);
    expect(parseLabNumber("1.234,5")).toBe(1234.5);
    expect(parseLabNumber("1,234.5")).toBe(1234.5);
    expect(parseLabNumber("<0,5")).toBe(0.5);
    expect(parseLabNumber("Negativo")).toBeNull();
    expect(parseLabNumber("")).toBeNull();
  });

  it("interpreta rangos de referencia habituales", () => {
    expect(parseRange("70 - 100")).toEqual({ low: 70, high: 100 });
    expect(parseRange("4,0 – 5,6")).toEqual({ low: 4, high: 5.6 });
    expect(parseRange("< 200")).toEqual({ low: null, high: 200 });
    expect(parseRange("> 45")).toEqual({ low: 45, high: null });
    expect(parseRange("≤ 5,6")).toEqual({ low: null, high: 5.6 });
    expect(parseRange("hasta 150")).toEqual({ low: null, high: 150 });
    expect(parseRange("Negativo")).toEqual({ low: null, high: null });
  });

  it("calcula el estado sin IA", () => {
    expect(labStatus(104, 70, 100)).toBe("alto");
    expect(labStatus(18, 30, 400)).toBe("bajo");
    expect(labStatus(41, 45, null)).toBe("bajo");
    expect(labStatus(150, null, 200)).toBe("normal");
    expect(labStatus(5, null, null)).toBe("sin_rango");
    expect(labStatus(null, 1, 2)).toBe("sin_rango");
  });
});
