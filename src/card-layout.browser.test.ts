/**
 * The card's top rows: the title and the floor buttons share one line, the
 * view controls get the row below it, and the drawing gets what is left,
 * never taller than the screen. The WebGL view fills its box instead of
 * keeping the canvas ratio (no more 16:9 strip on a phone held upright).
 */
import { afterEach, describe, expect, it } from "vitest";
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
});
