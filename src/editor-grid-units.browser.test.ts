import { afterEach, describe, expect, it } from "vitest";
import "./editor";
import type { FloorplanCardEditor } from "./editor";
import type { FloorplanCardConfig } from "./types";

const config = (units?: FloorplanCardConfig["units"]): FloorplanCardConfig => ({
  type: "custom:home-plan-card",
  width: 1000,
  height: 720,
  units,
  floors: [
    {
      id: "ground", name: "Ground", walls: [], openings: [], furniture: [],
      items: [], texts: [], trackers: [], areas: [],
    },
  ],
});

async function settle(editor: FloorplanCardEditor) {
  await editor.updateComplete;
  // The stage's ResizeObserver runs after layout; two frames let it land.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await editor.updateComplete;
}

async function mount(c: FloorplanCardConfig) {
  const editor = document.createElement("home-plan-card-editor") as FloorplanCardEditor;
  editor.style.width = "1300px";
  editor.hass = { states: {}, entities: {} } as unknown as FloorplanCardEditor["hass"];
  editor.setConfig(c);
  document.body.append(editor);
  await settle(editor);
  return editor;
}

const step = (editor: FloorplanCardEditor) =>
  (editor as unknown as { _gridStep: number })._gridStep;

const label = (editor: FloorplanCardEditor) =>
  editor.shadowRoot!.querySelector(".grid-scale")!.textContent!.trim();

/** The drawn gap between two vertical grid lines — what one square measures on screen. */
function verticalGap(editor: FloorplanCardEditor): number {
  const xs = [...editor.shadowRoot!.querySelectorAll("line.grid")]
    .filter((line) => line.getAttribute("x1") === line.getAttribute("x2"))
    .map((line) => Number(line.getAttribute("x1")))
    .sort((a, b) => a - b);
  return xs[1] - xs[0];
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("grid scale in the 2D editor", () => {
  it("draws a grid that measures a real length and says which", async () => {
    const editor = await mount(config());
    expect(step(editor)).toBeGreaterThanOrEqual(20);
    expect(label(editor)).toBe(`1 square = ${step(editor)} cm`);
    expect(verticalGap(editor)).toBeCloseTo(step(editor), 5);
  });

  it("coarsens the grid, and its label, as the plan is zoomed out", async () => {
    const editor = await mount(config());
    const before = step(editor);
    (editor as unknown as { _setZoom(z: number): void })._setZoom(0.3);
    await settle(editor);
    expect(step(editor)).toBeGreaterThan(before);
    expect(label(editor)).toBe(`1 square = ${step(editor)} cm`);
    expect(verticalGap(editor)).toBeCloseTo(step(editor), 5);
  });

  it("follows the plan's own grid when that changes", async () => {
    const editor = await mount(config());
    editor.setConfig({ ...config(), grid: 50 });
    await settle(editor);
    expect(step(editor)).toBeGreaterThanOrEqual(50);
    expect(step(editor) % 50).toBe(0);
  });

  it("labels the grid in the plan's unit", async () => {
    const editor = await mount(config("m"));
    expect(label(editor)).toMatch(/^1 square = [\d.]+ m$/);
  });
});

describe("length units in the inspector", () => {
  it("shows a wall in metres and writes centimetres", async () => {
    const c = config("m");
    c.floors![0].walls = [{ id: "wall", x1: 100, y1: 100, x2: 400, y2: 100, thickness: 10 }];
    const editor = await mount(c);
    (editor as unknown as { _selection: unknown[] })._selection = [{ kind: "wall", id: "wall" }];
    await settle(editor);
    const field = editor.shadowRoot!.querySelector<HTMLInputElement>("#field-x2")!;
    expect(field.value).toBe("4");
    const emitted: FloorplanCardConfig[] = [];
    editor.addEventListener("config-changed", (event) =>
      emitted.push((event as CustomEvent).detail.config));
    field.value = "4.5";
    field.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(editor);
    expect(emitted[emitted.length - 1]!.floors![0].walls![0].x2).toBe(450);
  });

  it("keeps the stored centimetres when the plan counts in centimetres", async () => {
    const c = config();
    c.floors![0].walls = [{ id: "wall", x1: 100, y1: 100, x2: 400, y2: 100, thickness: 10 }];
    const editor = await mount(c);
    (editor as unknown as { _selection: unknown[] })._selection = [{ kind: "wall", id: "wall" }];
    await settle(editor);
    const field = editor.shadowRoot!.querySelector<HTMLInputElement>("#field-x2")!;
    expect(field.value).toBe("400");
    const emitted: FloorplanCardConfig[] = [];
    editor.addEventListener("config-changed", (event) =>
      emitted.push((event as CustomEvent).detail.config));
    field.value = "450";
    field.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(editor);
    expect(emitted[emitted.length - 1]!.floors![0].walls![0].x2).toBe(450);
  });
});
