/**
 * The WebGL 3D view keeps the SVG view's transparencies and floor image:
 * wall opacity fades walls and opaque door/window panels, glass keeps its
 * pane alpha, room fill opacity reaches the slab, the floor background image
 * is passed to the layer, and sun dimming reaches the lights.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { FloorplanCardConfig } from "./types";
import type { WebglScene } from "./webgl3d/scene";

function config(extra: Partial<FloorplanCardConfig> = {}): FloorplanCardConfig {
  return {
    type: "custom:home-plan-card",
    width: 400,
    height: 300,
    view: "3d",
    renderer: "webgl",
    wallHeight: 60,
    wallOpacity: 0.45,
    sunDimming: true,
    floors: [{
      id: "f1",
      name: "Ground",
      walls: [{ id: "north", x1: 0, y1: 0, x2: 400, y2: 0 }],
      openings: [
        { id: "door", type: "door", x: 100, y: 0, angle: 0, length: 60, motion: "fixed" },
        { id: "window", type: "window", x: 240, y: 0, angle: 0, length: 80, motion: "fixed" },
      ],
      items: [],
      texts: [],
      furniture: [],
      trackers: [],
      areas: [{
        id: "room",
        points: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }],
        opacity: 0.25,
      }],
      image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='20'%3E%3Crect width='40' height='20' fill='red'/%3E%3C/svg%3E",
      imageFit: "contain",
      imageOpacity: 0.6,
    }],
    ...extra,
  } as unknown as FloorplanCardConfig;
}

async function mount() {
  const host = document.createElement("div");
  host.style.cssText = "width: 800px; height: 500px;";
  document.body.append(host);
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.setConfig(config());
  card.hass = {
    states: { "sun.sun": { entity_id: "sun.sun", state: "below_horizon", attributes: { elevation: 0, azimuth: 180 } } },
    entities: {},
  } as unknown as FloorplanCard["hass"];
  const scenes: WebglScene[] = [];
  (card as unknown as { _loadWebglLayer: () => Promise<unknown> })._loadWebglLayer = async () => ({
    createWebglLayer: (_canvas: HTMLCanvasElement, options: { scene: WebglScene }) => {
      scenes.push(options.scene);
      return {
        setScene(scene: WebglScene) { scenes.push(scene); },
        setCamera() {},
        pixelOf: () => null,
        dispose() {},
        info: { calls: 0, triangles: 0 },
      };
    },
  });
  host.append(card);
  await card.updateComplete;
  await vi.waitFor(() => expect(scenes.length).toBeGreaterThan(0));
  return { card, scenes, latest: () => scenes[scenes.length - 1]! };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("WebGL 3D appearance parity with the SVG view", () => {
  it("passes wall opacity, room opacity, glass alpha, floor image and sun dimming to the scene", async () => {
    const { latest } = await mount();
    const scene = latest();
    const wall = scene.prisms.find((p) => p.color !== "#8ec5ff" && p.z1 === 60 && p.opacity === 0.45);
    expect(wall).toBeDefined();
    const slab = scene.prisms.find((p) => p.z0 === -2 && p.z1 === 0);
    expect(slab?.opacity).toBe(0.25);
    const glass = scene.prisms.find((p) => p.glass);
    expect(glass?.opacity).toBeCloseTo(0.35, 6);
    expect(scene.floorImage).toMatchObject({ width: 400, height: 300, fit: "contain", opacity: 0.6 });
    expect(scene.floorImage?.href).toContain("data:image/svg+xml");
    // Sun at elevation 0° with sunDimming on is dimmer than full daylight.
    expect(scene.brightness).toBeDefined();
    expect(scene.brightness!).toBeLessThan(1);
  });

  it("describes WebGL turn/tilt even without navigation3d", async () => {
    const { card } = await mount();
    const label = card.shadowRoot!.querySelector(".plan")!.getAttribute("aria-label") ?? "";
    expect(label).toContain("turn and tilt");
    expect(label).toContain("two fingers");
  });

  it("rebuilds the scene when only wall opacity changes", async () => {
    const { card, scenes, latest } = await mount();
    const before = scenes.length;
    card.setConfig(config({ wallOpacity: 0.8 }));
    await card.updateComplete;
    await vi.waitFor(() => expect(scenes.length).toBeGreaterThan(before));
    expect(latest().prisms.some((p) => p.opacity === 0.8)).toBe(true);
    expect(latest().prisms.some((p) => p.opacity === 0.45)).toBe(false);
  });
});
