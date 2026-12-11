import { describe, expect, it } from "vitest";
import { overviewLevelOffset, overviewStack } from "./overview";
import type { Floor, Roof } from "./types";
import { makeFloor } from "./types";

/** A floor with a stable id and, when given, an explicit storey number. */
function level(id: string, lvl?: number, extra: Partial<Floor> = {}): Floor {
  return { ...makeFloor(id), id, ...(lvl === undefined ? {} : { level: lvl }), ...extra };
}

// A roof without a height, to reach the default the 3D view applies.
const roof = (id: string, height?: number): Roof => ({
  id,
  type: "gable",
  points: [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
  ...(height === undefined ? {} : { height }),
}) as Roof;

describe("overviewStack", () => {
  it("stands each floor at its own level, lowest first", () => {
    const ground = level("ground", 0);
    const first = level("first", 1);
    const stack = overviewStack([first, ground], {}, 60);
    expect(stack.levels.map((l) => l.floor.id)).toEqual(["ground", "first"]);
    expect(stack.levels.map((l) => l.z)).toEqual([0, 60]);
    // Two storeys of walls and no roof: the headroom is both of them.
    expect(stack.height).toBe(120);
  });

  it("falls back to the floor order when no level is set", () => {
    const stack = overviewStack([level("a"), level("b")], {}, 50);
    expect(stack.levels.map((l) => l.z)).toEqual([0, 50]);
    expect(stack.height).toBe(100);
  });

  it("keeps a basement under the ground floor without a negative offset", () => {
    const stack = overviewStack([level("ground", 0), level("cellar", -1)], {}, 60);
    expect(stack.levels.map((l) => l.floor.id)).toEqual(["cellar", "ground"]);
    expect(stack.levels.map((l) => l.z)).toEqual([0, 60]);
    expect(stack.height).toBe(120);
  });

  it("adds the tallest roof to the headroom", () => {
    const stack = overviewStack(
      [level("ground", 0, { roofs: [roof("r", 40)] }), level("first", 1, { roofs: [roof("r2", 25)] })],
      {},
      60
    );
    // Both storeys, plus the roof that reaches highest.
    expect(stack.height).toBe(120 + 40);
  });

  it("defaults an unset roof height the way the 3D view does", () => {
    const stack = overviewStack([level("ground", 0, { roofs: [roof("r")] })], {}, 60);
    // A gable with no height is 60% of the wall height, rounded (36).
    expect(stack.height).toBe(60 + 36);
  });

  it("leaves an outdoor floor out of the stack", () => {
    const inside = level("inside", 0);
    const yard = level("yard", 1, { isOutdoor: true });
    const stack = overviewStack([inside, yard], {}, 60);
    expect(stack.levels.map((l) => l.floor.id)).toEqual(["inside"]);
    expect(stack.height).toBe(60);
  });

  it("needs the wall height alone on a plan with no floors", () => {
    expect(overviewStack([], {}, 60)).toEqual({ levels: [], height: 60 });
  });
});

describe("overviewLevelOffset", () => {
  const ground = level("ground", 0);
  const first = level("first", 1);
  const floors = [ground, first];

  it("returns the storey's own height above the lowest floor", () => {
    expect(overviewLevelOffset(floors, ground, {}, 60)).toBe(0);
    expect(overviewLevelOffset(floors, first, {}, 60)).toBe(60);
  });

  it("returns zero for a floor outside the stack", () => {
    const yard = level("yard", 1, { isOutdoor: true });
    expect(overviewLevelOffset([...floors, yard], yard, {}, 60)).toBe(0);
    expect(overviewLevelOffset(floors, undefined, {}, 60)).toBe(0);
  });
});
