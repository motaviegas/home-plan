/**
 * Remember where each plan was left: the WebGL orbit camera, the viewer's
 * turn and the free zoom. Stored in `localStorage` so leaving the dashboard
 * or the app and coming back resumes the same view instead of snapping to
 * the fitted camera.
 *
 * Keyed by the plan's shape and floor ids, so unrelated cards never share a
 * view. Nothing is written to the Home Assistant config: this is viewer
 * state only, like the last floor viewed.
 */
import type { AreaZoomTransform } from "./render";
import {
  ORBIT_MAX_PHI,
  ORBIT_MAX_RADIUS_FACTOR,
  ORBIT_MIN_PHI,
  ORBIT_MIN_RADIUS_FACTOR,
  type OrbitState,
} from "./webgl3d/orbit";
import { getFloors, type FloorplanCardConfig } from "./types";

export interface StoredOrbit {
  theta: number;
  phi: number;
  /** Distance from the target, as a multiple of the fitted radius. */
  zoom: number;
  target: { x: number; y: number; z: number };
}

export interface PlanViewMemory {
  orbit?: StoredOrbit;
  rotation?: number;
  zoom?: AreaZoomTransform;
}

const KEY_PREFIX = "home-plan:view-";

/** Stable key for one plan: canvas size, renderer, title and floor ids. */
export function planViewKey(c: FloorplanCardConfig): string {
  const floors = getFloors(c).map((f) => f.id).join(",");
  const raw = `${c.width}x${c.height}|${c.renderer ?? "svg"}|${c.title ?? ""}|${floors}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${KEY_PREFIX}${(h >>> 0).toString(36)}`;
}

function storage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function finite(...values: unknown[]): boolean {
  return values.every((v) => typeof v === "number" && Number.isFinite(v));
}

/** Read the remembered view, or an empty object when nothing usable is stored. */
export function readPlanView(key: string): PlanViewMemory {
  const store = storage();
  if (!store || !key) return {};
  try {
    const parsed = JSON.parse(store.getItem(key) ?? "null") as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const raw = parsed as Record<string, unknown>;
    const out: PlanViewMemory = {};
    const orbit = raw.orbit as Record<string, unknown> | undefined;
    if (orbit && typeof orbit === "object") {
      const target = orbit.target as Record<string, unknown> | undefined;
      if (
        target &&
        finite(orbit.theta, orbit.phi, orbit.zoom, target.x, target.y, target.z)
      ) {
        out.orbit = {
          theta: orbit.theta as number,
          phi: orbit.phi as number,
          zoom: orbit.zoom as number,
          target: { x: target.x as number, y: target.y as number, z: target.z as number },
        };
      }
    }
    if (finite(raw.rotation)) out.rotation = raw.rotation as number;
    const zoom = raw.zoom as Record<string, unknown> | undefined;
    if (zoom && typeof zoom === "object" && finite(zoom.scale, zoom.txPercent, zoom.tyPercent)) {
      out.zoom = {
        scale: zoom.scale as number,
        txPercent: zoom.txPercent as number,
        tyPercent: zoom.tyPercent as number,
      };
    }
    return out;
  } catch {
    return {};
  }
}

/** Save the remembered view. An empty view removes the stored entry. */
export function writePlanView(key: string, memory: PlanViewMemory): void {
  const store = storage();
  if (!store || !key) return;
  try {
    if (!memory.orbit && memory.rotation === undefined && !memory.zoom) store.removeItem(key);
    else store.setItem(key, JSON.stringify(memory));
  } catch {
    /* storage blocked (private window, previews) — the session still keeps it */
  }
}

export function clearPlanView(key: string): void {
  const store = storage();
  if (!store || !key) return;
  try {
    store.removeItem(key);
  } catch {
    /* storage blocked */
  }
}

/** Pack the live orbit relative to the fitted radius, so another screen aspect keeps the zoom. */
export function packOrbit(orbit: OrbitState, fitRadius: number): StoredOrbit {
  const base = fitRadius > 0 ? fitRadius : 1;
  return {
    theta: orbit.theta,
    phi: orbit.phi,
    zoom: orbit.radius / base,
    target: { x: orbit.target.x, y: orbit.target.y, z: orbit.target.z },
  };
}

/** Unpack a stored orbit against the current fit, keeping it inside the orbit limits. */
export function unpackOrbit(stored: StoredOrbit | undefined, fitRadius: number): OrbitState | undefined {
  if (!stored || !(fitRadius > 0)) return undefined;
  if (
    !finite(stored.theta, stored.phi, stored.zoom, stored.target?.x, stored.target?.y, stored.target?.z)
  ) {
    return undefined;
  }
  const zoom = Math.min(
    ORBIT_MAX_RADIUS_FACTOR,
    Math.max(ORBIT_MIN_RADIUS_FACTOR, stored.zoom),
  );
  return {
    theta: stored.theta,
    phi: Math.min(ORBIT_MAX_PHI, Math.max(ORBIT_MIN_PHI, stored.phi)),
    radius: fitRadius * zoom,
    target: { x: stored.target.x, y: stored.target.y, z: stored.target.z },
  };
}
