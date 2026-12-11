import { describe, expect, it } from "vitest";
import {
  CM_PER_LENGTH_UNIT,
  displayLength,
  formatLength,
  isImperialUnit,
  lengthFromUnit,
  lengthToUnit,
} from "./units";

describe("length units", () => {
  it("reads one canvas unit as one centimetre", () => {
    expect(CM_PER_LENGTH_UNIT.cm).toBe(1);
    expect(lengthToUnit(300, "m")).toBe(3);
    expect(lengthToUnit(60, "in")).toBeCloseTo(23.622, 3);
    expect(lengthToUnit(60, "mm")).toBe(600);
  });

  it("writes a typed length back in centimetres, without float noise", () => {
    expect(lengthFromUnit(4.5, "m")).toBe(450);
    expect(lengthFromUnit(60, "cm")).toBe(60);
    expect(lengthFromUnit(23.62, "in")).toBe(59.995);
    expect(lengthFromUnit(1.5, "ft")).toBe(45.72);
    expect(lengthFromUnit(0.5, "mm")).toBe(0.05);
  });

  it("rounds a display value to what the unit can say", () => {
    expect(displayLength(100, "cm")).toBe(100);
    expect(displayLength(0.5, "mm")).toBe(5);
    expect(displayLength(60, "in")).toBe(23.62);
    expect(displayLength(123.456, "m")).toBe(1.235);
  });

  it("formats a length with its unit", () => {
    expect(formatLength(300, "cm")).toBe("300 cm");
    expect(formatLength(300, "m")).toBe("3 m");
    expect(formatLength(60, "mm")).toBe("600 mm");
    expect(formatLength(60, "in")).toBe("23.62 in");
    expect(formatLength(60, "ft")).toBe("1.969 ft");
    expect(formatLength(20, "m")).toBe("0.2 m");
  });

  it("names the imperial family", () => {
    expect(isImperialUnit("in")).toBe(true);
    expect(isImperialUnit("ft")).toBe(true);
    expect(isImperialUnit("mm")).toBe(false);
    expect(isImperialUnit("cm")).toBe(false);
    expect(isImperialUnit("m")).toBe(false);
  });

  it("cannot move a stored length through a round trip", () => {
    for (const unit of ["mm", "cm", "m", "in", "ft"] as const) {
      for (const cm of [8, 20, 60, 100, 300, 1234.5]) {
        // Within a tenth of a centimetre: a box can hold no more than the unit
        // prints, and that is why a length is only written back when the
        // person edits that very field.
        expect(lengthFromUnit(displayLength(cm, unit), unit)).toBeCloseTo(cm, 1);
      }
    }
  });
});
