/**
 * The editor's visible grid, as a real measure.
 *
 * The grid used to be a fixed gap in canvas units: it followed neither the
 * plan's scale nor the zoom, so a square was an abstract square that told you
 * nothing about the room. It now stands for a length — the plan's own `grid`
 * (20 units, so 20 cm in a plan drawn in centimetres) times a whole number,
 * chosen so a square stays readable on screen at the current zoom.
 *
 * The step is always a whole multiple of the plan's grid, so every drawn line
 * also falls on a snap point. That is why the multipliers are integers: 50 %
 * steps would drift off the grid the plan snaps to.
 */
import { DEFAULT_GRID } from "./types";
import { formatLength } from "./units";
import type { LengthUnit } from "./types";

/**
 * The smallest a grid square may look before the editor coarsens it, in CSS
 * pixels. A square is a guide, not a ruler: below about this size the lines
 * stop reading as separate cells and the grid becomes a wash of grey.
 */
export const MIN_GRID_SQUARE_PX = 20;

/**
 * Multiples of the plan's grid the editor may draw, smallest first. Zooming
 * out climbs the list; `1` is the plan's own grid, which is as fine as the
 * grid ever gets.
 */
export const GRID_MULTIPLIERS: readonly number[] = [1, 2, 5, 10, 20, 50, 100];

/**
 * The visible grid step, in canvas units (centimetres).
 *
 * `pxPerCm` is how many screen pixels one canvas unit takes at the current
 * zoom; `0` or an unknown size leaves the plan's own grid untouched, so a
 * canvas that has not been measured yet still draws a grid.
 */
export function gridStepCm(
  gridCm: number,
  pxPerCm: number,
  minPx = MIN_GRID_SQUARE_PX
): number {
  const base = Number.isFinite(gridCm) && gridCm > 0 ? gridCm : DEFAULT_GRID;
  if (!Number.isFinite(pxPerCm) || pxPerCm <= 0) return base;
  for (const multiplier of GRID_MULTIPLIERS) {
    if (base * multiplier * pxPerCm >= minPx) return base * multiplier;
  }
  return base * GRID_MULTIPLIERS[GRID_MULTIPLIERS.length - 1];
}

/** The label beside the canvas: `1 square = 50 cm`. */
export function gridLabel(stepCm: number, unit: LengthUnit): string {
  return `1 square = ${formatLength(stepCm, unit)}`;
}
