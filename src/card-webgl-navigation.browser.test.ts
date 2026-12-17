/**
 * The WebGL 3D view's hand gestures, in the real card, following
 * OrbitControls: one finger or the left button orbits (turns and tilts) the
 * house, the right button or Shift/Ctrl/Meta + left moves it, two fingers
 * move it and pinch to zoom, and a flick glides briefly after release. The
 * camera arithmetic is unit-tested in `webgl3d/orbit.test.ts`; what needs a
 * browser is the wiring — which pointer events reach the plan and which
 * camera state they change.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { FloorplanCardConfig } from "./types";
import type { OrbitState } from "./webgl3d/orbit";

let seq = 0;
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function mount() {
  const host = document.createElement("div");
  host.style.cssText = "width: 800px; height: 500px;";
  document.body.append(host);
  const n = seq++;
  const config = {
    type: "custom:home-plan-card",
    width: 1000,
    height: 600,
    view: "3d",
    renderer: "webgl",
    floors: [{
      id: `webgl-nav-${n}`,
      name: "Ground",
      walls: [],
      openings: [],
      items: [],
      texts: [],
      furniture: [],
      trackers: [],
      areas: [],
    }],
  } as unknown as FloorplanCardConfig;
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.setConfig(config);
  card.hass = { states: {}, entities: {} } as FloorplanCard["hass"];
  const orbits: OrbitState[] = [];
  // The real chunk is not served by the test runner: stand in a layer that
  // records the camera the card asks it to draw.
  (card as unknown as { _loadWebglLayer: () => Promise<unknown> })._loadWebglLayer = async () => ({
    createWebglLayer: (_canvas: HTMLCanvasElement, options: { orbit: OrbitState }) => {
      orbits.push(options.orbit);
      return {
        setScene() {},
        setCamera(orbit: OrbitState) {
          orbits.push(orbit);
        },
        pixelOf: () => null,
        dispose() {},
        info: { calls: 0, triangles: 0 },
      };
    },
  });
  host.append(card);
  await card.updateComplete;
  await vi.waitFor(() => expect(orbits.length).toBeGreaterThan(0));
  const plan = card.shadowRoot!.querySelector<HTMLElement>(".plan")!;
  const latest = () => orbits[orbits.length - 1]!;
  const orbitNow = () => (card as unknown as { _orbit?: OrbitState })._orbit;
  const send = (
    type: string,
    id: number,
    x: number,
    y: number,
    pointerType: "mouse" | "touch" = "mouse",
    extra: Record<string, unknown> = {}
  ) =>
    plan.dispatchEvent(new PointerEvent(type, {
      pointerId: id,
      pointerType,
      isPrimary: id === 1,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: x,
      clientY: y,
      bubbles: true,
      composed: true,
      cancelable: true,
      ...extra,
    }));
  const settle = async () => {
    await frame();
    await card.updateComplete;
    await frame();
  };
  return { card, plan, orbits, latest, orbitNow, send, settle };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("the WebGL 3D hand gestures", () => {
  it("orbits with one finger in both axes, without moving the target", async () => {
    const t = await mount();
    const start = t.latest();
    const r = t.plan.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    t.send("pointerdown", 1, x, y, "touch");
    t.send("pointermove", 1, x + 70, y + 45, "touch");
    await t.settle();
    const moved = t.latest();
    expect(moved.theta).toBeLessThan(start.theta);
    // Like OrbitControls, dragging down tilts the view towards the floor.
    expect(moved.phi).toBeGreaterThan(start.phi);
    expect(moved.radius).toBeCloseTo(start.radius, 9);
    expect(moved.target).toEqual(start.target);
    await wait(100);
    t.send("pointerup", 1, x + 70, y + 45, "touch");
    await t.settle();
  });

  it("orbits with the left button, moves with the right button, and moves with Shift + left", async () => {
    const cases: Array<{ button: number; extra: Record<string, unknown>; mode: "rotate" | "pan" }> = [
      { button: 0, extra: {}, mode: "rotate" },
      { button: 2, extra: { button: 2, buttons: 2 }, mode: "pan" },
      { button: 0, extra: { shiftKey: true }, mode: "pan" },
    ];
    for (const c of cases) {
      document.body.replaceChildren();
      const t = await mount();
      const start = t.latest();
      const r = t.plan.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      t.send("pointerdown", 1, x, y, "mouse", { button: c.button, buttons: c.button === 2 ? 2 : 1, ...c.extra });
      t.send("pointermove", 1, x + 50, y - 30, "mouse", { button: c.button, buttons: c.button === 2 ? 2 : 1, ...c.extra });
      await t.settle();
      const moved = t.latest();
      if (c.mode === "rotate") {
        expect(moved.theta).not.toBeCloseTo(start.theta, 6);
        expect(moved.phi).not.toBeCloseTo(start.phi, 6);
        expect(moved.target).toEqual(start.target);
      } else {
        expect(moved.theta).toBeCloseTo(start.theta, 9);
        expect(moved.phi).toBeCloseTo(start.phi, 9);
        expect(moved.target.x).not.toBeCloseTo(start.target.x, 3);
        expect(moved.target.y).not.toBeCloseTo(start.target.y, 3);
      }
      await wait(100);
      t.send("pointerup", 1, x + 50, y - 30, "mouse", { button: c.button, buttons: 0, ...c.extra });
      await t.settle();
    }
  });

  it("zooms in with two fingers spreading and out with them closing", async () => {
    const t = await mount();
    const start = t.latest();
    const r = t.plan.getBoundingClientRect();
    const cy = r.top + r.height / 2;
    const left = r.left + 300;
    const right = r.left + 400;
    t.send("pointerdown", 1, left, cy, "touch");
    t.send("pointerdown", 2, right, cy, "touch", { isPrimary: false });
    t.send("pointermove", 2, right + 100, cy, "touch", { isPrimary: false });
    await t.settle();
    const zoomedIn = t.latest();
    expect(zoomedIn.radius).toBeLessThan(start.radius);
    // Both fingers moving together move the picture without zooming.
    t.send("pointermove", 1, left + 80, cy + 40, "touch");
    t.send("pointermove", 2, right + 180, cy + 40, "touch", { isPrimary: false });
    await t.settle();
    const panned = t.latest();
    expect(panned.radius).toBeCloseTo(zoomedIn.radius, 6);
    expect(panned.target.x).not.toBeCloseTo(zoomedIn.target.x, 3);
    expect(panned.target.y).not.toBeCloseTo(zoomedIn.target.y, 3);
    t.send("pointerup", 2, right + 180, cy + 40, "touch", { isPrimary: false });
    // One finger left over keeps panning from where the pinch left it.
    t.send("pointermove", 1, left + 130, cy + 40, "touch");
    await t.settle();
    const carried = t.latest();
    expect(carried.target.x).not.toBeCloseTo(panned.target.x, 3);
    t.send("pointerup", 1, left + 130, cy + 40, "touch");
    await t.settle();
  });

  it("zooms in on wheel up and out on wheel down, like the SVG view", async () => {
    const t = await mount();
    const start = t.latest();
    const r = t.plan.getBoundingClientRect();
    const wheel = (deltaY: number) => {
      const ev = new WheelEvent("wheel", {
        deltaY,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      t.plan.dispatchEvent(ev);
      return ev;
    };
    expect(wheel(-100).defaultPrevented).toBe(true);
    await t.settle();
    expect(t.latest().radius).toBeLessThan(start.radius);
    const zoomed = t.latest();
    wheel(100);
    await t.settle();
    expect(t.latest().radius).toBeGreaterThan(zoomed.radius);
  });

  it("glides briefly after a flick is released", async () => {
    const t = await mount();
    const r = t.plan.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    t.send("pointerdown", 1, x, y, "touch");
    t.send("pointermove", 1, x + 80, y, "touch");
    const atRelease = t.orbitNow()!.theta;
    t.send("pointerup", 1, x + 80, y, "touch");
    await wait(120);
    const glided = t.orbitNow()!.theta;
    expect(Math.abs(glided - atRelease)).toBeGreaterThan(0.01);
  });
});
