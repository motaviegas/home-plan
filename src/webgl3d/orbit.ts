/**
 * The orbit camera of the WebGL 3D view (`renderer: "webgl"`).
 *
 * This is the pure half: state, the camera pose three.js is given, and the
 * projection the card uses to place its HTML overlay (badges, labels, text,
 * panels) over the canvas. It has no three.js import on purpose — the card's
 * main bundle must not grow by a renderer — and `orbit.test.ts` pins the
 * projection to the same numbers the layer draws with.
 *
 * Coordinates are the card's own: x right, y DOWN, z up, in canvas units. The
 * world three.js sees is right-handed, so `world()` writes y as −y; that is the
 * only place the flip happens, exactly as in `hero-geometry.ts`.
 *
 * The camera looks at `target` from a sphere around it: `theta` is the azimuth
 * (0 = from the north of the plan), `phi` the elevation above the floor plane
 * (0 = level with it, π/2 = straight down), `radius` the distance. A one-finger
 * or left-button drag turns and tilts the camera (`orbitRotate`), like
 * OrbitControls; two fingers or the right/modifier button move `target`; the
 * wheel and a pinch change `radius`.
 */

/** Vertical field of view, in degrees. Wide enough to read a room, narrow enough not to distort. */
export const ORBIT_FOV = 40;
/** The camera never goes level with the floor (it would see the walls edge-on) nor straight down. */
export const ORBIT_MIN_PHI = 0.15;
export const ORBIT_MAX_PHI = 1.45;
/** How much of the fitted distance the zoom may take away or add. */
export const ORBIT_MIN_RADIUS_FACTOR = 0.3;
export const ORBIT_MAX_RADIUS_FACTOR = 3.5;
/** Rotation speed, matching the OrbitControls demo that inspired this hand. */
export const ORBIT_ROTATE_SPEED = 0.7;
/** Time constant of the post-release glide, in ms (OrbitControls damping feel). */
export const ORBIT_INERTIA_TAU_MS = 80;

/** Decay factor for a glide step of `dtMs`; frame-rate independent. */
export function orbitInertiaDecay(dtMs: number): number {
  return Number.isFinite(dtMs) && dtMs > 0 ? Math.exp(-dtMs / ORBIT_INERTIA_TAU_MS) : 1;
}

export interface OrbitState {
  /** Azimuth in radians. 0 looks at the plan from its north edge. */
  theta: number;
  /** Elevation in radians, between {@link ORBIT_MIN_PHI} and {@link ORBIT_MAX_PHI}. */
  phi: number;
  /** Distance from `target`, in canvas units. */
  radius: number;
  /** The point the camera looks at, in plan coordinates. */
  target: { x: number; y: number; z: number };
}

/** A point in plan coordinates. */
export interface PlanPoint3 {
  x: number;
  y: number;
  z: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Card plan coordinates (y down) → right-handed world (y up). */
export function world(p: PlanPoint3): [number, number, number] {
  return [p.x, -p.y, p.z];
}

/**
 * The camera that frames a whole plan: far enough that the plan's bounding
 * sphere fits the vertical field of view, looking from the south at a
 * three-quarter elevation — the angle a 3D viewer opens on.
 */
export function orbitFit(planW: number, planH: number, wallHeight: number, aspect = planW / planH): OrbitState {
  const w = planW > 0 ? planW : 1000;
  const h = planH > 0 ? planH : 600;
  const wall = wallHeight > 0 ? wallHeight : 0;
  const sphere = 0.5 * Math.hypot(w, h) + wall * 0.5;
  // Fit the sphere in both fields of view: a narrow box (a phone held upright)
  // has a smaller horizontal angle, so the camera steps back until the plan
  // fits across as well as up and down.
  const halfV = (ORBIT_FOV / 2) * Math.PI / 180;
  const boxAspect = aspect > 0 ? aspect : w / h > 0 ? w / h : 1;
  const half = Math.min(halfV, Math.atan(Math.tan(halfV) * boxAspect));
  const radius = (sphere / Math.sin(half)) * 1.05;
  return {
    theta: 0,
    phi: 0.95,
    radius,
    target: { x: w / 2, y: h / 2, z: wall * 0.3 },
  };
}

/**
 * OrbitControls' drag-to-orbit: dragging right turns the house, dragging down
 * tilts it towards the floor plan (more from above). The angle is measured
 * against the canvas height in CSS pixels, like OrbitControls, so a drag
 * across the same part of the box turns the same amount on a phone and on a
 * desktop, whatever the zoom. `viewSize` defaults to 600 px for callers with
 * no box yet.
 */
export function orbitRotate(s: OrbitState, dxPx: number, dyPx: number, viewSize = 600): OrbitState {
  if (!Number.isFinite(dxPx) || !Number.isFinite(dyPx)) return s;
  const span = Math.max(1, Number.isFinite(viewSize) && viewSize > 0 ? viewSize : 600);
  const perPx = (2 * Math.PI * ORBIT_ROTATE_SPEED) / span;
  return {
    ...s,
    theta: s.theta - dxPx * perPx,
    phi: clamp(s.phi + dyPx * perPx, ORBIT_MIN_PHI, ORBIT_MAX_PHI),
  };
}

/** The camera's own axes in world space, for panning and for the layer. */
export function orbitBasis(s: OrbitState): {
  position: [number, number, number];
  target: [number, number, number];
  forward: [number, number, number];
  right: [number, number, number];
  up: [number, number, number];
} {
  const t = world(s.target);
  const cosPhi = Math.cos(s.phi);
  const position: [number, number, number] = [
    t[0] + s.radius * cosPhi * Math.sin(s.theta),
    t[1] + s.radius * cosPhi * Math.cos(s.theta),
    t[2] + s.radius * Math.sin(s.phi),
  ];
  const forward = normalise([t[0] - position[0], t[1] - position[1], t[2] - position[2]]);
  const right = normalise(cross(forward, [0, 0, 1]));
  const up = cross(right, forward);
  return { position, target: t, forward, right, up };
}

function normalise(v: [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross(a: [number, number, number], b: [number, number, number]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: [number, number, number], b: [number, number, number]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Move the picture with the hand: a drag right shows more of the plan's left,
 * a drag down shows more of its top. The step is the world distance one screen
 * pixel covers at the target's depth, so the plan follows the pointer at any
 * zoom. `viewH` is the canvas height in CSS pixels — the box the pointer
 * travels over — while `boxW`/`boxH` are the plan's own bounds, which keep
 * `target` inside the plan plus half a plan of slack so the house cannot be
 * lost off-screen. Passing the plan height as `viewH` (the default) keeps the
 * old callers working when plan units and screen pixels are the same.
 */
export function orbitPan(
  s: OrbitState,
  dxPx: number,
  dyPx: number,
  boxW: number,
  boxH: number,
  viewH = boxH
): OrbitState {
  if (!(boxW > 0 && boxH > 0) || !(viewH > 0) || !Number.isFinite(dxPx) || !Number.isFinite(dyPx)) return s;
  const k = (2 * Math.tan((ORBIT_FOV / 2) * Math.PI / 180) * s.radius) / viewH;
  const { right, up } = orbitBasis(s);
  const tx = s.target.x - (right[0] * dxPx - up[0] * dyPx) * k;
  const ty = s.target.y - (-right[1] * dxPx + up[1] * dyPx) * k;
  const tz = s.target.z + up[2] * dyPx * k;
  return {
    ...s,
    target: {
      x: clamp(tx, -boxW * 0.5, boxW * 1.5),
      y: clamp(ty, -boxH * 0.5, boxH * 1.5),
      z: clamp(tz, -boxH, boxH),
    },
  };
}

/** Zoom by a factor, inside the fitted distance's own range. */
export function orbitZoom(s: OrbitState, factor: number, fitRadius: number): OrbitState {
  if (!Number.isFinite(factor) || factor <= 0) return s;
  const min = fitRadius * ORBIT_MIN_RADIUS_FACTOR;
  const max = fitRadius * ORBIT_MAX_RADIUS_FACTOR;
  return { ...s, radius: clamp(s.radius * factor, min, max) };
}

/**
 * Where a plan point lands on the canvas, as fractions of its width and
 * height, or `null` when it is behind the camera. This is the same projection
 * the layer's `PerspectiveCamera` performs, written out so the card can place
 * its HTML overlay without importing three.js.
 */
export function orbitProject(
  s: OrbitState,
  x: number,
  y: number,
  z: number,
  aspect: number
): { x: number; y: number } | null {
  if (!(aspect > 0)) return null;
  const { position, forward, right, up } = orbitBasis(s);
  const p = world({ x, y, z });
  const v: [number, number, number] = [p[0] - position[0], p[1] - position[1], p[2] - position[2]];
  const depth = dot(v, forward);
  if (!(depth > 0.01)) return null;
  const tan = Math.tan((ORBIT_FOV / 2) * Math.PI / 180);
  const ndcX = dot(v, right) / (depth * tan * aspect);
  const ndcY = dot(v, up) / (depth * tan);
  return { x: (ndcX + 1) / 2, y: (1 - ndcY) / 2 };
}

/** The screen-space direction a plan direction points to, for ripples and leader lines. */
export function orbitDirection(
  s: OrbitState,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  aspect: number
): { x: number; y: number } {
  const a = orbitProject(s, x, y, z, aspect);
  const b = orbitProject(s, x + dx, y + dy, z, aspect);
  if (!a || !b) return { x: 1, y: 0 };
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}
