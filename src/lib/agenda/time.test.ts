import { describe, expect, it } from "vitest";
import { addDays, daysInMonth, startOfWeek, zonedParts, zonedToUtc } from "./time";

describe("zona horaria de la agenda", () => {
  it("convierte hora de Madrid a UTC en invierno (UTC+1) y verano (UTC+2)", () => {
    expect(zonedToUtc("2026-01-15", "10:00").toISOString()).toBe("2026-01-15T09:00:00.000Z");
    expect(zonedToUtc("2026-07-15", "10:00").toISOString()).toBe("2026-07-15T08:00:00.000Z");
  });

  it("resuelve los días de cambio de hora", () => {
    // 29 mar 2026: a las 02:00 pasa a 03:00 (UTC+2)
    expect(zonedToUtc("2026-03-29", "12:00").toISOString()).toBe("2026-03-29T10:00:00.000Z");
    expect(zonedToUtc("2026-03-28", "12:00").toISOString()).toBe("2026-03-28T11:00:00.000Z");
    // 25 oct 2026: vuelve a UTC+1
    expect(zonedToUtc("2026-10-25", "12:00").toISOString()).toBe("2026-10-25T11:00:00.000Z");
  });

  it("ida y vuelta con zonedParts, también en otras zonas", () => {
    const i = zonedToUtc("2026-11-30", "18:45");
    expect(zonedParts(i)).toMatchObject({ date: "2026-11-30", time: "18:45", weekday: 1 });
    const ba = zonedToUtc("2026-11-30", "09:00", "America/Argentina/Buenos_Aires");
    expect(ba.toISOString()).toBe("2026-11-30T12:00:00.000Z");
  });

  it("utilidades de calendario", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(startOfWeek("2026-11-29")).toBe("2026-11-23"); // domingo → lunes anterior
    expect(startOfWeek("2026-11-30")).toBe("2026-11-30");
    expect(daysInMonth("2028-02-10")).toBe(29);
  });
});
