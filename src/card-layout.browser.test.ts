/**
 * The card's top rows: the title and the floor buttons share one line, the
 * view controls get the row below it, and the drawing gets what is left,
 * never taller than the screen. The 3D view fills its box instead of keeping
 * the canvas ratio (no more 16:9 strip on a phone held upright), for the WebGL
 * renderer and the SVG isometric one.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "@vitest/browser/context";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import { emptyConfig, getFloors, type FloorplanCardConfig } from "./types";

let seq = 0;

async function mount(extra: Partial<FloorplanCardConfig> = {}, hostCss = "width: 360px;") {
  const host = document.createElement("div");
  host.style.cssText = hostCss;
  document.body.append(host);
  const n = seq++;
  const base = { ...emptyConfig("custom:home-plan-card"), width: 1000, height: 600,
    title: "Machado Santos", view: "3d", showViewControls: true, ...extra } as FloorplanCardConfig;
  const floor = getFloors(base)[0];
  floor.id = `layout-ground-${n}`;
  floor.name = "Ground";
  floor.short = "G";
  floor.walls = [{ id: "north", x1: 40, y1: 40, x2: 960, y2: 40 }];
  floor.areas = [];
  base.floors = [floor, { ...structuredClone(floor), id: `layout-upper-${n}`, name: "Upper", short: "U" }];
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.setConfig(base);
  card.hass = { states: {}, entities: {} } as FloorplanCard["hass"];
  host.append(card);
  await card.updateComplete;
  return { host, card, root: card.shadowRoot!, config: base };
}

afterEach(() => { document.body.replaceChildren(); });

describe("card layout", () => {
  it("puts the title and floor buttons on one row and the controls in a row above the drawing", async () => {
    const { root } = await mount();
    const top = root.querySelector(".card-top")!.getBoundingClientRect();
    const title = root.querySelector(".card-top .card-title")!.getBoundingClientRect();
    const switcher = root.querySelector(".card-top .floor-switcher")!.getBoundingClientRect();
    const controls = root.querySelector(".view-controls")!.getBoundingClientRect();
    const stage = root.querySelector(".stage")!.getBoundingClientRect();

    expect(root.querySelector(".card-top .card-title")!.textContent).toBe("Machado Santos");
    // Same line: their vertical centres line up.
    expect(Math.abs((title.top + title.bottom) / 2 - (switcher.top + switcher.bottom) / 2)).toBeLessThanOrEqual(2);
    // Title on the left, buttons on the right of it.
    expect(switcher.left).toBeGreaterThanOrEqual(title.right - 1);
    // Title row, then controls, then the plan — no switcher left over the plan.
    expect(controls.top).toBeGreaterThanOrEqual(top.bottom - 1);
    expect(controls.bottom).toBeLessThanOrEqual(stage.top + 1);
    expect(root.querySelector(".plan .floor-switcher")).toBeNull();
  });

  it("puts a compact title and the floor buttons in the row glued below the controls", async () => {
    const { root } = await mount({ compactHeader: true });
    const top = root.querySelector(".card-top")!.getBoundingClientRect();
    const title = root.querySelector(".card-top .plan-title")!.getBoundingClientRect();
    const switcher = root.querySelector(".card-top .floor-switcher")!.getBoundingClientRect();
    const controls = root.querySelector(".view-controls")!.getBoundingClientRect();
    const stage = root.querySelector(".stage")!.getBoundingClientRect();

    expect(root.querySelector(".card-top .plan-title")!.textContent).toBe("Machado Santos");
    expect(root.querySelector(".plan .plan-title")).toBeNull();
    expect(Math.abs((title.top + title.bottom) / 2 - (switcher.top + switcher.bottom) / 2)).toBeLessThanOrEqual(2);
    expect(switcher.left).toBeGreaterThanOrEqual(title.right - 1);
    // Title row and controls are attached, with no gap between them or above the plan.
    expect(Math.abs(controls.top - top.bottom)).toBeLessThanOrEqual(1);
    expect(Math.abs(stage.top - controls.bottom)).toBeLessThanOrEqual(1);
    expect(getComputedStyle(root.querySelector(".card-shell")!).rowGap).toBe("0px");
  });

  it("puts the zoom buttons in the view-controls row instead of over the plan", async () => {
    const { root } = await mount({ zoomControls: true });
    const controls = root.querySelector(".view-controls")!;
    const zoomIn = controls.querySelector<HTMLButtonElement>('button[aria-label="Zoom in"]')!;
    const zoomOut = controls.querySelector<HTMLButtonElement>('button[aria-label="Zoom out a step"]')!;
    const box = controls.getBoundingClientRect();

    expect(zoomIn).not.toBeNull();
    expect(zoomOut).not.toBeNull();
    for (const button of [zoomIn, zoomOut]) {
      const r = button.getBoundingClientRect();
      expect(r.left).toBeGreaterThanOrEqual(box.left - 1);
      expect(r.right).toBeLessThanOrEqual(box.right + 1);
      expect(r.bottom).toBeLessThanOrEqual(box.bottom + 1);
    }
    expect(root.querySelector(".plan .zoom-steps")).toBeNull();
  });

  it("never grows past its height limit and keeps the drawing inside the card", async () => {
    const { card, root } = await mount({ title: undefined, width: 1000, height: 1480 });
    card.style.setProperty("--fp-card-max-height", "300px");
    const cardBox = card.getBoundingClientRect();
    const stage = root.querySelector(".stage")!.getBoundingClientRect();
    const plan = root.querySelector(".plan")!.getBoundingClientRect();
    const controls = root.querySelector(".view-controls")!.getBoundingClientRect();

    expect(cardBox.height).toBeLessThanOrEqual(301);
    expect(controls.bottom).toBeLessThanOrEqual(stage.top + 1);
    expect(stage.bottom).toBeLessThanOrEqual(cardBox.bottom + 1);
    expect(plan.width).toBeLessThanOrEqual(stage.width + 1);
    expect(plan.height).toBeLessThanOrEqual(stage.height + 1);
  });

  it("makes the WebGL view fill its stage box, whatever the canvas ratio", async () => {
    const { root } = await mount({
      title: undefined, width: 1600, height: 900, renderer: "webgl", view: "3d",
    }, "width: 360px; height: 620px;");
    const planEl = root.querySelector(".plan")!;
    const stageEl = root.querySelector(".stage")!;
    const plan = planEl.getBoundingClientRect();
    const stage = stageEl.getBoundingClientRect();

    expect(planEl.classList.contains("webgl")).toBe(true);
    expect(stageEl.classList.contains("webgl-stage")).toBe(true);
    expect(Math.abs(plan.width - stage.width)).toBeLessThan(1.5);
    expect(Math.abs(plan.height - stage.height)).toBeLessThan(1.5);
    expect(plan.height).toBeGreaterThan(plan.width);
  });

  it("hides the plan behind a loading bar until the first paint", async () => {
    const { root } = await mount();
    const plan = root.querySelector(".plan")!;
    expect(root.querySelector(".plan-loading-bar")).not.toBeNull();
    expect(getComputedStyle(plan).opacity).toBe("0");
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0)))
    );
    expect(root.querySelector(".plan-loading-bar")).toBeNull();
    expect(getComputedStyle(plan).opacity).toBe("1");
  });

  it("does not hide the WebGL canvas behind the opacity gate while loading", async () => {
    const { root } = await mount({ title: undefined, renderer: "webgl", view: "3d" });
    const plan = root.querySelector(".plan")!;
    expect(plan.classList.contains("webgl")).toBe(true);
    expect(getComputedStyle(plan).opacity).toBe("1");
    if (plan.classList.contains("loading")) {
      expect(getComputedStyle(root.querySelector(".items")!).opacity).toBe("0");
    }
  });

  it("starts drawing the WebGL view when a hidden card becomes visible", async () => {
    const { host, card, root } = await mount({
      title: undefined, renderer: "webgl", view: "3d",
    }, "width: 360px; display: none;");
    // The real chunk is not served by the test runner: stand in a layer that
    // records the viewport the card asks it to draw.
    const draws: Array<[number, number]> = [];
    (card as unknown as { _loadWebglLayer: () => Promise<unknown> })._loadWebglLayer = async () => ({
      createWebglLayer: (_canvas: HTMLCanvasElement, options: { viewport: { pxW: number; pxH: number; dpr: number } }) => {
        draws.push([options.viewport.pxW, options.viewport.pxH]);
        return {
          setScene() {},
          setCamera(_orbit: unknown, viewport: { pxW: number; pxH: number; dpr: number }) {
            draws.push([viewport.pxW, viewport.pxH]);
          },
          pixelOf: () => null,
          dispose() {},
          info: { calls: 0, triangles: 0 },
        };
      },
    });
    expect(root.querySelector(".plan-loading-bar")).not.toBeNull();
    expect(draws).toEqual([]);
    host.style.display = "block";
    // No touch or drag: the size observer alone must mount the layer and
    // clear the loading bar.
    await vi.waitFor(() => {
      expect(root.querySelector(".plan-loading-bar")).toBeNull();
      expect(draws.length).toBeGreaterThan(0);
      expect(draws[0]![0]).toBeGreaterThan(0);
      expect(draws[0]![1]).toBeGreaterThan(0);
    }, { timeout: 3000 });
  });

  it("gives the SVG 3D view a tall stage on a phone held upright", async () => {
    const before = { width: window.innerWidth, height: window.innerHeight };
    await page.viewport(390, 844);
    try {
      const { root } = await mount({ width: 1600, height: 900, view: "3d" }, "width: 360px;");
      const stageEl = root.querySelector(".stage")!;
      const stage = stageEl.getBoundingClientRect();
      const plan = root.querySelector(".plan")!.getBoundingClientRect();

      expect(stageEl.classList.contains("iso-stage")).toBe(true);
      expect(stageEl.classList.contains("webgl-stage")).toBe(false);
      // Tall, not the canvas's 16:9 strip.
      expect(stage.height).toBeGreaterThan(stage.width * 1.2);
      // The whole drawing still fits, centred in the tall box.
      expect(plan.width).toBeLessThanOrEqual(stage.width + 1);
      expect(plan.height).toBeLessThanOrEqual(stage.height + 1);
      expect(Math.abs((plan.top + plan.bottom) / 2 - (stage.top + stage.bottom) / 2)).toBeLessThanOrEqual(2);
    } finally {
      await page.viewport(before.width, before.height);
    }
  });
});
