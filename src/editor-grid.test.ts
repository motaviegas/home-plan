import { describe, expect, it } from "vitest";
import { GRID_MULTIPLIERS, MIN_GRID_SQUARE_PX, gridLabel, gridStepCm } from "./editor-grid";
import { DEFAULT_GRID } from "./types";

/** At 1 px/cm a 20 cm grid is readable, so the plan's own step survives. */
const PX_PER_CM = 1;

describe("grid step", () => {
  it("draws the plan's own grid when a square is readable", () => {
    expect(gridStepCm(DEFAULT_GRID, PX_PER_CM)).toBe(20);
    expect(gridStepCm(DEFAULT_GRID, 3)).toBe(20);
  });

  it("coarsens to a whole multiple of the plan's grid as the plan gets smaller", () => {
    // 20 cm at 0.9 px/cm is 18 px, under the readable minimum: the next whole
    // multiple that clears it wins, so every line stays on a snap point.
    expect(gridStepCm(20, 0.9)).toBe(40);
    expect(gridStepCm(20, 0.2)).toBe(100);
    expect(gridStepCm(20, 0.04)).toBe(1000);
  });

  it("never draws a finer grid than the plan's own", () => {
    for (const px of [0.001, 0.5, 1, 5, 50]) {
      expect(gridStepCm(20, px)).toBeGreaterThanOrEqual(20);
    }
  });

  it("prefers a 50 cm square for a 10 cm plan, as the request's example", () => {
    expect(gridStepCm(10, 0.5)).toBe(50);
  });

  it("always clears the readable minimum, unless even the coarsest step cannot", () => {
    for (const px of [0.05, 0.1, 0.3, 0.6, 0.9, 2]) {
      const step = gridStepCm(20, px);
      const largest = 20 * GRID_MULTIPLIERS[GRID_MULTIPLIERS.length - 1];
      expect(step * px >= MIN_GRID_SQUARE_PX || step === largest).toBe(true);
    }
  });

  it("falls back to the plan's grid before the canvas has been measured", () => {
    expect(gridStepCm(20, 0)).toBe(20);
    expect(gridStepCm(20, Number.NaN)).toBe(20);
    expect(gridStepCm(20, 0.001)).toBe(2000);
    // A broken grid value cannot take the grid away entirely.
    expect(gridStepCm(0, 1)).toBe(DEFAULT_GRID);
    expect(gridStepCm(Number.NaN, 1)).toBe(DEFAULT_GRID);
  });
});

describe("grid label", () => {
  it("names what one square measures, in the plan's unit", () => {
    expect(gridLabel(50, "cm")).toBe("1 square = 50 cm");
    expect(gridLabel(50, "m")).toBe("1 square = 0.5 m");
    expect(gridLabel(40, "mm")).toBe("1 square = 400 mm");
    expect(gridLabel(50, "in")).toBe("1 square = 19.69 in");
  });
});
