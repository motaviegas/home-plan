import { describe, expect, it } from "vitest";
import { projectedCanvasSize as cardCanvasSize, projectPlanPoint as cardProjectPlanPoint } from "../projection";
import { rotatePlanPoint as cardRotate } from "../render";
import {
  HERO_PX_PER_UNIT, centrePlanPoint, heroScale, projectPlanPoint, projectedCanvasSize,
  rotatePlanPoint, worldOf,
} from "./hero-geometry";

/**
 * The hero layer repeats twenty lines of the card's projection on purpose — it
 * ships as its own chunk and must not import the card. These cases are what
 * keeps the two copies honest: if either side moves, this fails instead of the
 * drawing drifting a few pixels away from the walls.
 */
const FRAMES = [
  { w: 400, h: 300, wallHeight: 60, padding: 4 },
  { w: 1000, h: 800, wallHeight: 120, padding: 6 },
  { w: 800, h: 600, wallHeight: 0, padding: 2, lowerDepth: 40 },
  { w: 1000, h: 800, wallHeight: 60, padding: 4, orbitSpan: Math.SQRT2 * Math.hypot(1000, 800) },
];

describe("the hero layer's projection is the card's projection", () => {
  it.each(FRAMES)("sizes the canvas the same way: %j", (frame) => {
    expect(projectedCanvasSize(frame)).toEqual(cardCanvasSize({ ...frame, projection: "iso" }));
  });

  it.each(FRAMES)("maps the same points: %j", (frame) => {
    for (const x of [0, 1, frame.w / 2, frame.w - 1, frame.w]) {
      for (const y of [0, 1, frame.h / 3, frame.h]) {
        for (const z of [0, 10, 55]) {
          expect(projectPlanPoint(x, y, frame, z)).toEqual(cardProjectPlanPoint(x, y, { ...frame, projection: "iso" }, z));
        }
      }
    }
  });

  it.each([0, 90, 180, 270, 45, -90])("turns a point the same way: %i degrees", (angle) => {
    for (const [x, y] of [[0, 0], [400, 300], [123, 87], [-20, 500]]) {
      expect(rotatePlanPoint(x, y, 400, 300, angle)).toEqual(cardRotate(x, y, 400, 300, angle));
    }
  });

  it("looks at the point the canvas centre shows", () => {
    for (const frame of FRAMES) {
      const centre = centrePlanPoint(frame);
      const { w, h } = projectedCanvasSize(frame);
      const drawn = projectPlanPoint(centre.x, centre.y, frame);
      expect(drawn.x).toBeCloseTo(w / 2, 6);
      expect(drawn.y).toBeCloseTo(h / 2, 6);
    }
  });

  it("keeps one world unit one canvas unit, turned the card's way", () => {
    // The world is right-handed where the plan is not: y flips, z stands up.
    expect(worldOf(10, 20, 5)).toEqual([10, -20, 5]);
    // √1.5 is not a rounding of 1.2: it is what makes equal foreshortening add up.
    expect(HERO_PX_PER_UNIT).toBeCloseTo(Math.sqrt(1.5), 12);
  });
});

describe("a hero piece keeps its proportion", () => {
  it("takes one factor from the tighter of the two slot ratios", () => {
    expect(heroScale({ w: 200, h: 90 }, { w: 100, d: 45 })).toBe(2);
    expect(heroScale({ w: 200, h: 20 }, { w: 100, d: 45 })).toBeCloseTo(20 / 45, 12);
    expect(heroScale({ w: 20, h: 90 }, { w: 100, d: 45 })).toBeCloseTo(0.2, 12);
  });

  it("is the same number on every axis, so the mesh never stretches", () => {
    // A real case: the P0 test car is 450.0 × 201.9 cm in a 450 × 200 slot. The
    // depth is the tighter fit, so the piece is a hair narrower than the slot —
    // never wider, and never squashed to fill it.
    const slot = { w: 450, h: 200 };
    const native = { w: 450, d: 201.9 };
    const s = heroScale(slot, native);
    expect(s * native.d).toBeCloseTo(200, 6);
    expect(s * native.w).toBeLessThanOrEqual(450 + 1e-9);
    expect(s * native.w).toBeGreaterThan(440);
  });

  it("gives zero rather than NaN for a broken model", () => {
    expect(heroScale({ w: 200, h: 90 }, { w: 0, d: 45 })).toBe(0);
    expect(heroScale({ w: 200, h: 90 }, { w: -1, d: 45 })).toBe(0);
    expect(heroScale({ w: 200, h: 90 }, { w: 100, d: 0 })).toBe(0);
    expect(heroScale({ w: 0, h: 0 }, { w: 100, d: 45 })).toBe(0);
  });
});
