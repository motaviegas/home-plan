/**
 * The WebGL 3D view's own hand gestures, in the real card: one finger or a
 * drag moves the picture along the pointer, two fingers move it and pinch to
 * zoom, and the wheel or a trackpad pinch zooms in the same direction as the
 * SVG view. The camera arithmetic is unit-tested in `webgl3d/orbit.test.ts`;
 * what needs a browser is the wiring — which pointer events reach the plan and
 * which camera state they change.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { FloorplanCardConfig } from "./types";
import type { OrbitState } from "./webgl3d/orbit";

let seq = 0;
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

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
  return { card, plan, orbits, latest, send, settle };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("the WebGL 3D hand gestures", () => {
  it("moves the picture with one finger in x and y, without turning the camera", async () => {
    const t = await mount();
    const start = t.latest();
    const r = t.plan.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    t.send("pointerdown", 1, x, y, "touch");
    t.send("pointermove", 1, x + 70, y + 45, "touch");
    await t.settle();
    const moved = t.latest();
    expect(moved.theta).toBeCloseTo(start.theta, 9);
    expect(moved.phi).toBeCloseTo(start.phi, 9);
    expect(moved.radius).toBeCloseTo(start.radius, 9);
    expect(moved.target.x).not.toBeCloseTo(start.target.x, 3);
    expect(moved.target.y).not.toBeCloseTo(start.target.y, 3);
    t.send("pointerup", 1, x + 70, y + 45, "touch");
    await t.settle();
  });

  it("moves the picture with the left mouse button too, and the right button still works", async () => {
    for (const button of [0, 2]) {
      document.body.replaceChildren();
      const t = await mount();
      const start = t.latest();
      const r = t.plan.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      t.send("pointerdown", 1, x, y, "mouse", { button, buttons: button === 2 ? 2 : 1 });
      t.send("pointermove", 1, x + 50, y - 30, "mouse", { button, buttons: button === 2 ? 2 : 1 });
      await t.settle();
      const moved = t.latest();
      expect(moved.theta).toBeCloseTo(start.theta, 9);
      expect(moved.phi).toBeCloseTo(start.phi, 9);
      expect(moved.target.x).not.toBeCloseTo(start.target.x, 3);
      expect(moved.target.y).not.toBeCloseTo(start.target.y, 3);
      t.send("pointerup", 1, x + 50, y - 30, "mouse", { button, buttons: 0 });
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
    // One finger left over keeps moving the picture instead of freezing.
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
});
