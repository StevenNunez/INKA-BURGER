import { expect, it } from "vitest";
import { inicioDelDia, instanteDeChile, sumarDias } from "./negocio";

it("el día del cambio de hora parte a la 01:00, sin caerse", () => {
  expect(instanteDeChile("2027-09-05", 0)).toBeNull();
  expect(inicioDelDia("2027-09-05").toISOString()).toBe("2027-09-05T04:00:00.000Z");
  expect(inicioDelDia("2026-12-22").toISOString()).toBe("2026-12-22T03:00:00.000Z");
});

it("suma días cruzando el año", () => {
  expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
});
