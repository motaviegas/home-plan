import { describe, expect, it } from "vitest";
import {
  ORBIT_MAX_PHI,
  ORBIT_MIN_PHI,
  ORBIT_MAX_RADIUS_FACTOR,
  ORBIT_MIN_RADIUS_FACTOR,
  ORBIT_ROTATE_SPEED,
  orbitDirection,
  orbitFit,
  orbitInertiaDecay,
  orbitPan,
  orbitProject,
  orbitRotate,
  orbitZoom,
} from "./orbit";

const fit = orbitFit(1000, 600, 60);

describe("orbitFit", () => {
  it("frames the plan from a three-quarter view, looking at its middle", () => {
    expect(fit.radius).toBeGreaterThan(0);
    expect(fit.target).toEqual({ x: 500, y: 300, z: 18 });
    expect(fit.phi).toBeGreaterThan(0.5);
    expect(fit.phi).toBeLessThan(1.2);
  });

  it("survives a plan with no size", () => {
    const s = orbitFit(0, 0, 0);
    expect(Number.isFinite(s.radius)).toBe(true);
    expect(s.radius).toBeGreaterThan(0);
  });

  it("steps back for a narrow box so the plan fits across it too", () => {
    expect(orbitFit(1000, 600, 60, 0.5).radius).toBeGreaterThan(fit.radius);
    expect(orbitFit(1000, 600, 60, 2).radius).toBe(fit.radius);
  });
});

describe("orbitProject", () => {
  it("puts the point the camera looks at in the middle of the canvas", () => {
    const p = orbitProject(fit, fit.target.x, fit.target.y, fit.target.z, 1000 / 600);
    expect(p).not.toBeNull();
    expect(p!.x).toBeCloseTo(0.5, 6);
    expect(p!.y).toBeCloseTo(0.5, 6);
  });

  it("moves a point across the canvas as the camera turns", () => {
    const a = orbitProject(fit, 100, 100, 0, 1000 / 600)!;
    const b = orbitProject(orbitRotate(fit, 200, 0), 100, 100, 0, 1000 / 600)!;
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(0.01);
  });

  it("says nothing for a point behind the camera", () => {
    // The camera sits at target + offset; a point one more offset away is
    // behind it, and must not be drawn.
    const offset = fit.radius * Math.cos(fit.phi);
    const behind = { x: fit.target.x, y: fit.target.y - offset * 2, z: fit.target.z + fit.radius * Math.sin(fit.phi) * 2 };
    expect(orbitProject(fit, behind.x, behind.y, behind.z, 1)).toBeNull();
  });

  it("rejects a box with no aspect", () => {
    expect(orbitProject(fit, 500, 300, 0, 0)).toBeNull();
  });
});

describe("orbitRotate", () => {
  it("turns on a horizontal drag and tilts down towards the floor on a vertical drag", () => {
    const s = orbitRotate(fit, 100, 0, 400);
    expect(s.theta).toBeLessThan(fit.theta);
    expect(s.phi).toBe(fit.phi);
    // Like OrbitControls, dragging down raises the camera over the plan.
    const t = orbitRotate(fit, 0, 100, 400);
    expect(t.phi).toBeGreaterThan(fit.phi);
  });

  it("turns by OrbitControls' height-based amount, whatever the box size", () => {
    const short = orbitRotate(fit, 0, 20, 400);
    const tall = orbitRotate(fit, 0, 20, 800);
    expect(short.phi - fit.phi).toBeCloseTo((2 * Math.PI * ORBIT_ROTATE_SPEED * 20) / 400, 9);
    expect(short.phi - fit.phi).toBeCloseTo(2 * (tall.phi - fit.phi), 9);
  });

  it("keeps the elevation between its limits", () => {
    expect(orbitRotate(fit, 0, 10_000).phi).toBe(ORBIT_MAX_PHI);
    expect(orbitRotate(fit, 0, -10_000).phi).toBe(ORBIT_MIN_PHI);
  });

  it("ignores a broken delta and survives a bad box size", () => {
    expect(orbitRotate(fit, NaN, 0)).toBe(fit);
    expect(Number.isFinite(orbitRotate(fit, 10, 10, 0).theta)).toBe(true);
  });
});

describe("orbitInertiaDecay", () => {
  it("decays smoothly with time and is frame-rate independent", () => {
    expect(orbitInertiaDecay(0)).toBe(1);
    expect(orbitInertiaDecay(80)).toBeCloseTo(Math.exp(-1), 9);
    expect(orbitInertiaDecay(16) * orbitInertiaDecay(16)).toBeCloseTo(orbitInertiaDecay(32), 9);
    expect(orbitInertiaDecay(-5)).toBe(1);
  });
});

describe("orbitZoom", () => {
  it("moves the camera in and out, inside the fitted range", () => {
    expect(orbitZoom(fit, 0.5, fit.radius).radius).toBeCloseTo(fit.radius * 0.5);
    expect(orbitZoom(fit, 1e6, fit.radius).radius).toBeCloseTo(fit.radius * ORBIT_MAX_RADIUS_FACTOR);
    expect(orbitZoom(fit, 1e-6, fit.radius).radius).toBeCloseTo(fit.radius * ORBIT_MIN_RADIUS_FACTOR);
  });

  it("ignores a nonsense factor", () => {
    expect(orbitZoom(fit, 0, fit.radius)).toBe(fit);
    expect(orbitZoom(fit, NaN, fit.radius)).toBe(fit);
  });
});

describe("orbitPan", () => {
  it("moves the target with the hand, and keeps it near the plan", () => {
    const moved = orbitPan(fit, 100, 50, 1000, 600);
    expect(moved.target.x).not.toBe(fit.target.x);
    const far = orbitPan(fit, 1e6, 1e6, 1000, 600);
    expect(far.target.x).toBeLessThanOrEqual(1500);
    expect(far.target.y).toBeLessThanOrEqual(900);
  });

  it("does nothing without a box", () => {
    expect(orbitPan(fit, 10, 10, 0, 0)).toBe(fit);
  });

  it("follows the pointer one screen pixel per pixel on a box of any scale", () => {
    const aspect = 800 / 400;
    const s = orbitFit(1000, 600, 60, aspect);
    const before = orbitProject(s, s.target.x, s.target.y, s.target.z, aspect)!;
    const moved = orbitPan(s, 120, -80, 1000, 600, 400);
    const after = orbitProject(moved, s.target.x, s.target.y, s.target.z, aspect)!;
    expect((after.x - before.x) * 800).toBeCloseTo(120, 6);
    expect((after.y - before.y) * 400).toBeCloseTo(-80, 6);
  });

  it("still clamps the target to the plan's bounds, not the box height", () => {
    const far = orbitPan(fit, 1e6, 1e6, 1000, 600, 400);
    expect(far.target.x).toBeLessThanOrEqual(1500);
    expect(far.target.y).toBeLessThanOrEqual(900);
  });
});

describe("orbitDirection", () => {
  it("reports a unit direction on screen", () => {
    const d = orbitDirection(fit, 500, 300, 0, 100, 0, 1000 / 600);
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1, 6);
  });
});
