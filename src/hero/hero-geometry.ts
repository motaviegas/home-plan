/**
 * The pure half of the hero layer: where the picture goes, and how big a mesh
 * is allowed to be.
 *
 * These functions are a deliberate copy of `src/projection.ts` and
 * `src/plan-zoom.ts`, not an import. The layer ships as its own chunk, and
 * importing the card's modules would drag the card into it — so the twenty
 * lines are repeated and `hero-geometry.test.ts` pins them to the originals for
 * a grid of frames and rotations. A drift is a test failure, not a drawing that
 * is quietly 3 px off.
 *
 * Why an orthographic camera reproduces this projection at all: the card's two
 * rows, u = (x − y)·cos30 and v = (x + y)·sin30 − z, have equal length and are
 * perpendicular, so they ARE an orthographic view — from (1,1,1), 35.26° up.
 * Card plan coordinates are (x right, y DOWN, z up), which is left-handed;
 * writing y as −y gives a right-handed world, and then three.js's own camera
 * lands on the card's pixels exactly. `worldOf` is the only place that happens.
 */

/** Canvas pixels per world unit: cos30² + sin30² = 1 + ½, and √1.5 = 1.2247. */
export const HERO_PX_PER_UNIT = Math.sqrt(1.5);
const ISO_COS = Math.sqrt(3) / 2;
const ISO_SIN = 0.5;

/** The card's `DisplayFrame`, as far as anything here reads it. */
export interface HeroFrame {
  w: number;
  h: number;
  wallHeight: number;
  padding?: number;
  lowerDepth?: number;
  orbitSpan?: number;
}

/** One piece to draw. `w × h` is the plan slot; the mesh keeps its proportion. */
export interface HeroPropSpec {
  /** Stable id, so a rebuild can be skipped when nothing moved. */
  id: string;
  /** Which prepared model, e.g. `hero-test`. */
  model: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Plan rotation in degrees. */
  angle?: number;
  /** Tone for the whole piece, as a CSS colour. */
  color?: string;
}

/** Same box as the card's `projectedCanvasSize`. */
export function projectedCanvasSize(f: HeroFrame): { w: number; h: number } {
  const span = f.orbitSpan ?? f.w + f.h;
  return {
    w: span * ISO_COS + 2 * (f.padding ?? 0),
    h: span * ISO_SIN + f.wallHeight + (f.lowerDepth ?? 0) + 2 * (f.padding ?? 0),
  };
}

/** Same mapping as the card's `projectPlanPoint`, in the card's own units. */
export function projectPlanPoint(x: number, y: number, f: HeroFrame, z = 0): { x: number; y: number } {
  const margin = ((f.orbitSpan ?? f.w + f.h) - f.w - f.h) / 2;
  return {
    x: (x - y) * ISO_COS + (f.h + margin) * ISO_COS + (f.padding ?? 0),
    y: (x + y + margin) * ISO_SIN + f.wallHeight - z + (f.padding ?? 0),
  };
}

/** Exact quarter turns, so 0/90/180/270 give whole numbers and nothing drifts. */
function rotationBasis(angle: number): { cos: number; sin: number } {
  const a = ((angle % 360) + 360) % 360;
  switch (a) {
    case 0: return { cos: 1, sin: 0 };
    case 90: return { cos: 0, sin: 1 };
    case 180: return { cos: -1, sin: 0 };
    case 270: return { cos: 0, sin: -1 };
    default: return { cos: Math.cos((a * Math.PI) / 180), sin: Math.sin((a * Math.PI) / 180) };
  }
}

/** The box a plan of `w × h` occupies once it is turned by `rot`. */
function rotatedCanvasSize(w: number, h: number, rot: number): { w: number; h: number } {
  const { cos, sin } = rotationBasis(rot);
  return { w: Math.abs(cos) * w + Math.abs(sin) * h, h: Math.abs(sin) * w + Math.abs(cos) * h };
}

/**
 * The card's `rotatePlanPoint`: a point of the plan, in the turned frame the 3D
 * view is drawn in. A hero piece is placed and turned by this, so it follows
 * the viewer's turn exactly as the SVG does — including a turn caught mid-way,
 * which the tween passes through as an arbitrary angle.
 */
export function rotatePlanPoint(x: number, y: number, w: number, h: number, angle: number): { x: number; y: number } {
  const a = ((angle % 360) + 360) % 360;
  if (a === 90) return { x: h - y, y: x };
  if (a === 180) return { x: w - x, y: h - y };
  if (a === 270) return { x: y, y: w - x };
  if (a === 0) return { x, y };
  const { cos, sin } = rotationBasis(a);
  const d = rotatedCanvasSize(w, h, a);
  return {
    x: (x - w / 2) * cos - (y - h / 2) * sin + d.w / 2,
    y: (x - w / 2) * sin + (y - h / 2) * cos + d.h / 2,
  };
}

/** Card plan coordinates (y down) → right-handed world (y up, z up). */
export function worldOf(x: number, y: number, z = 0): [number, number, number] {
  return [x, -y, z];
}

/**
 * The plan point the canvas centre shows. It is the linear system above solved
 * for (x, y) at the canvas centre and z = 0, which is where the camera looks.
 */
export function centrePlanPoint(f: HeroFrame): { x: number; y: number } {
  const { w: W, h: H } = projectedCanvasSize(f);
  const margin = ((f.orbitSpan ?? f.w + f.h) - f.w - f.h) / 2;
  const ox = (f.h + margin) * ISO_COS + (f.padding ?? 0);
  const oy = f.wallHeight + (f.padding ?? 0);
  const u = (W / 2 - ox) / ISO_COS;   // = x − y
  const v = (H / 2 - oy) / ISO_SIN - margin; // = x + y
  return { x: (u + v) / 2, y: (v - u) / 2 };
}

/**
 * ONE number for the whole mesh — the owner's rule. Width and depth are both
 * tied to it, so a piece can be resized but never stretched; the smaller of the
 * two fits wins, so the piece stays inside its plan slot.
 */
export function heroScale(slot: { w: number; h: number }, native: { w: number; d: number }): number {
  if (!(native.w > 0) || !(native.d > 0)) return 0;
  const sx = slot.w / native.w;
  const sy = slot.h / native.d;
  const s = Math.min(sx, sy);
  return Number.isFinite(s) && s > 0 ? s : 0;
}
