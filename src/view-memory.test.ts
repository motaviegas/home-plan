import { afterEach, describe, expect, it } from "vitest";
import type { FloorplanCardConfig } from "./types";
import {
  ORBIT_MAX_PHI,
  ORBIT_MAX_RADIUS_FACTOR,
  ORBIT_MIN_PHI,
  ORBIT_MIN_RADIUS_FACTOR,
  orbitFit,
} from "./webgl3d/orbit";
import {
  clearPlanView,
  packOrbit,
  planViewKey,
  readPlanView,
  unpackOrbit,
  writePlanView,
} from "./view-memory";

function makeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => [...data.keys()][index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
}

const storage = makeStorage();

afterEach(() => {
  delete (globalThis as unknown as { localStorage?: Storage }).localStorage;
});

function installStorage(): void {
  storage.clear();
  (globalThis as unknown as { localStorage?: Storage }).localStorage = storage;
}

function plan(extra: Partial<FloorplanCardConfig> = {}): FloorplanCardConfig {
  return {
    type: "custom:home-plan-card",
    width: 1000,
    height: 600,
    title: "Home",
    floors: [{ id: "ground", name: "Ground", walls: [], items: [] }],
    ...extra,
  } as unknown as FloorplanCardConfig;
}

describe("plan view memory", () => {
  it("keys a plan by size, renderer, title and floor ids", () => {
    const a = planViewKey(plan());
    expect(planViewKey(plan())).toBe(a);
    expect(planViewKey(plan({ width: 1200 }))).not.toBe(a);
    expect(planViewKey(plan({ renderer: "webgl" }))).not.toBe(a);
    expect(planViewKey(plan({ title: "Other" }))).not.toBe(a);
    expect(
      planViewKey(
        plan({
          floors: [
            { id: "ground", name: "Ground", walls: [], items: [] },
            { id: "upper", name: "Upper", walls: [], items: [] },
          ] as never,
        }),
      ),
    ).not.toBe(a);
  });

  it("packs and unpacks the orbit relative to the fitted radius", () => {
    const fit = orbitFit(1000, 600, 120, 1);
    const orbit = {
      theta: 1.2,
      phi: 0.6,
      radius: fit.radius * 0.5,
      target: { x: 200, y: 300, z: 40 },
    };
    const stored = packOrbit(orbit, fit.radius);
    expect(stored.zoom).toBeCloseTo(0.5);
    const back = unpackOrbit(stored, fit.radius);
    expect(back?.theta).toBeCloseTo(1.2);
    expect(back?.phi).toBeCloseTo(0.6);
    expect(back?.radius).toBeCloseTo(fit.radius * 0.5);
    expect(back?.target).toEqual({ x: 200, y: 300, z: 40 });
  });

  it("clamps the stored orbit to the orbit limits and rejects bad data", () => {
    const fit = orbitFit(1000, 600, 120, 1);
    const back = unpackOrbit(
      { theta: 0.5, phi: 99, zoom: 99, target: { x: 1, y: 2, z: 3 } },
      fit.radius,
    );
    expect(back?.phi).toBe(ORBIT_MAX_PHI);
    expect(back?.radius).toBeCloseTo(fit.radius * ORBIT_MAX_RADIUS_FACTOR);

    const low = unpackOrbit(
      { theta: 0.5, phi: -99, zoom: 0, target: { x: 1, y: 2, z: 3 } },
      fit.radius,
    );
    expect(low?.phi).toBe(ORBIT_MIN_PHI);
    expect(low?.radius).toBeCloseTo(fit.radius * ORBIT_MIN_RADIUS_FACTOR);

    expect(unpackOrbit(undefined, fit.radius)).toBeUndefined();
    expect(
      unpackOrbit(
        { theta: Number.NaN, phi: 0.5, zoom: 1, target: { x: 1, y: 2, z: 3 } },
        fit.radius,
      ),
    ).toBeUndefined();
  });

  it("writes, reads and clears one plan's remembered view", () => {
    installStorage();
    const key = planViewKey(plan());
    expect(readPlanView(key)).toEqual({});

    const memory = {
      orbit: { theta: 0.4, phi: 0.7, zoom: 1.4, target: { x: 1, y: 2, z: 3 } },
      rotation: 90,
      zoom: { scale: 2, txPercent: -15, tyPercent: -25 },
    };
    writePlanView(key, memory);
    expect(readPlanView(key)).toEqual(memory);

    clearPlanView(key);
    expect(readPlanView(key)).toEqual({});

    writePlanView(key, { rotation: 180 });
    writePlanView(key, {});
    expect(readPlanView(key)).toEqual({});
  });

  it("ignores malformed stored data", () => {
    installStorage();
    const key = planViewKey(plan());
    storage.setItem(key, "{not json");
    expect(readPlanView(key)).toEqual({});
    storage.setItem(key, JSON.stringify({ rotation: "90", zoom: { scale: 2 } }));
    expect(readPlanView(key)).toEqual({});
  });
});
