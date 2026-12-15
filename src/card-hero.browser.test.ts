import { afterEach, expect, it } from "vitest";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { FloorplanCardConfig } from "./types";

/**
 * `heroes: true` on the card, in the states a user can actually be in.
 *
 * The chunk is not served in this suite, so the card takes its fallback path —
 * which is exactly the path a browser without WebGL, an offline tablet or a
 * refused chunk takes. What is pinned: the SVG always shows the piece, and the
 * layer never leaves a dead canvas behind.
 */
const CAR = { id: "car", type: "heroCar", x: 200, y: 150, w: 200, h: 90 };

async function mount(extra: Partial<FloorplanCardConfig> = {}) {
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.style.width = "800px";
  card.setConfig({
    type: "custom:home-plan-card", width: 400, height: 300, view: "3d",
    wallHeight: 60, furniture3d: true, walls: [], openings: [], items: [],
    furniture: [CAR], ...extra,
  } as FloorplanCardConfig);
  document.body.append(card);
  await card.updateComplete;
  return { card, root: card.shadowRoot! };
}

afterEach(() => { document.body.innerHTML = ""; });

it("offers the layer's canvas only when the option and the 3D view are on", async () => {
  const off = await mount();
  expect(off.root.querySelector("canvas.hero-layer")).toBeNull();
  document.body.innerHTML = "";

  const flat = await mount({ heroes: true, view: "2d" });
  expect(flat.root.querySelector("canvas.hero-layer")).toBeNull();
  document.body.innerHTML = "";

  const on = await mount({ heroes: true });
  expect(on.root.querySelector("canvas.hero-layer")).not.toBeNull();
});

it("keeps the piece in the SVG while the chunk is unavailable", async () => {
  const { root } = await mount({ heroes: true });
  // The card still draws the piece exactly as it did before the layer existed.
  expect(root.querySelectorAll('.fp-iso-furniture[data-id="car"]').length).toBeGreaterThan(0);
});

it("leaves no canvas behind when WebGL2 is missing", async () => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    if (kind === "webgl2" || kind === "webgl") return null;
    return (real as unknown as (...a: unknown[]) => unknown).call(this, kind, ...rest);
  } as typeof HTMLCanvasElement.prototype.getContext;
  try {
    const { card, root } = await mount({ heroes: true });
    // The probe runs a moment later; give the card the update it asks for.
    await new Promise((r) => setTimeout(r, 50));
    await card.updateComplete;
    expect(root.querySelector("canvas.hero-layer")).toBeNull();
    expect(root.querySelectorAll('.fp-iso-furniture[data-id="car"]').length).toBeGreaterThan(0);
  } finally {
    HTMLCanvasElement.prototype.getContext = real;
  }
});
