/**
 * The floors overview: every storey of a building in one 3D view.
 *
 * A plan draws one floor at a time, which is right for editing and for a wall
 * tablet in a room — but an owner with three storeys and a roof full of solar
 * panels wanted to see the whole house standing at once, roof included. The
 * card already stacks floors when the active floor is an outdoor courtyard
 * (`isOutdoor`); this is the same idea for an ordinary indoor plan, driven by
 * the card-level `overview` option instead of by a courtyard.
 *
 * The arithmetic lives here rather than in the card so it can be read and
 * tested on its own: how high each floor stands, and how much room the whole
 * stack — roof tops included — needs on the canvas.
 */

import { defaultRoofHeight } from "./projection";
import { getFloorRoofs, resolveFloorLevel, type Floor } from "./types";

/** One floor of the stack, at its own height above the lowest storey. */
export interface OverviewLevel {
  floor: Floor;
  /** The storey number this floor sits at (basement may be negative). */
  level: number;
  /** Height of this floor's own floor plane above the lowest storey. */
  z: number;
}

export interface OverviewStack {
  /** Indoor floors, lowest first. */
  levels: OverviewLevel[];
  /**
   * Headroom the whole stack needs, in canvas units: every storey's walls
   * plus the tallest roof on top. The card hands this to the display frame so
   * the stack is not clipped at the top of the canvas.
   */
  height: number;
}

/**
 * Stack every **indoor** floor of the plan by its resolved level.
 *
 * Outdoor floors are left out on purpose. A courtyard is not a storey: it is
 * the ground the others stand on, and a plan with one already renders the
 * whole building from that floor (see `Floor.isOutdoor`), so stacking it here
 * would draw the house twice.
 *
 * Levels come from `resolveFloorLevel`, the same answer the outdoor stack and
 * the 3D navigation use: an explicit `level`, else the Home Assistant floor
 * registry, else the floor's order among indoor floors. The lowest floor is
 * the base, so a basement simply extends the stack downwards and nothing
 * needs a negative offset.
 */
export function overviewStack(
  floors: readonly Floor[],
  hass: unknown,
  wallHeight: number
): OverviewStack {
  const indoor = floors.filter((f) => !f.isOutdoor);
  if (!indoor.length) return { levels: [], height: wallHeight };

  const withLevel = indoor.map((floor) => ({ floor, level: resolveFloorLevel(floor, floors, hass) }));
  const minLevel = Math.min(...withLevel.map((l) => l.level));
  const maxLevel = Math.max(...withLevel.map((l) => l.level));
  // The tallest roof decides the headroom: one gable two storeys up reaches
  // higher than anything else in the stack, and a roof that did not fit would
  // be cut off by the top of the canvas.
  const roofTop = Math.max(
    0,
    ...indoor.flatMap((f) =>
      getFloorRoofs(f).map((r) => r.height ?? defaultRoofHeight(r.type ?? "gable", wallHeight))
    )
  );
  return {
    levels: withLevel
      .sort((a, b) => a.level - b.level)
      .map((l) => ({ ...l, z: (l.level - minLevel) * wallHeight })),
    height: (maxLevel - minLevel + 1) * wallHeight + roofTop,
  };
}

/**
 * How high a floor's own floor plane stands in the overview, in canvas units —
 * 0 when the overview is off, the floor is outdoors, or the floor is not part
 * of the stack.
 *
 * The card uses this to lift the overlay (device badges, room names, text and
 * info-panels) from the ground plane to the storey they belong to. Without
 * it a badge would sit at the bottom of the stack while the floor it belongs
 * to stands two storeys above it.
 */
export function overviewLevelOffset(
  floors: readonly Floor[],
  floor: Floor | undefined,
  hass: unknown,
  wallHeight: number
): number {
  if (!floor || floor.isOutdoor) return 0;
  const entry = overviewStack(floors, hass, wallHeight).levels.find((l) => l.floor.id === floor.id);
  return entry ? entry.z : 0;
}
