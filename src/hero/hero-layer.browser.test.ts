import { afterEach, describe, expect, it } from "vitest";
import { createHeroLayer } from "./hero-layer";
import { projectPlanPoint, projectedCanvasSize } from "./hero-geometry";

/**
 * The layer in a real browser: a real context, a real GLB, real pixels.
 *
 * What is pinned here is the claim the whole feature rests on — that a three.js
 * orthographic camera lands on the card's own projected pixels — plus the plain
 * fact that a mesh reaches the canvas at all.
 */
const FRAME = { w: 400, h: 300, wallHeight: 60, padding: 4 };
const PLAN = { w: 400, h: 300 };
const SIZE = projectedCanvasSize(FRAME);

function canvas(pxW = SIZE.w, pxH = SIZE.h): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = pxW;
  c.height = pxH;
  c.style.width = `${pxW}px`;
  c.style.height = `${pxH}px`;
  document.body.append(c);
  return c;
}

const PROPS = [{ id: "car", model: "hero-test", x: 200, y: 150, w: 200, h: 90 }];

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the hero layer", () => {
  it("lands a plan point on the card's own pixel, within half a pixel", async () => {
    const element = canvas();
    const layer = await createHeroLayer(element, {
      frame: FRAME, rot: 0, plan: PLAN,
      viewport: { pxW: SIZE.w, pxH: SIZE.h, dpr: 1 },
      props: PROPS, tone: "#c9d2dd",
    });
    try {
      // The canvas is the projected box at 1:1 here, so the card's units and the
      // layer's CSS pixels are the same unit — the case that can be checked
      // exactly.
      let worst = 0;
      for (const [x, y, z] of [[0, 0, 0], [FRAME.w, 0, 0], [FRAME.w, FRAME.h, 0], [0, FRAME.h, 0], [200, 150, 0], [200, 150, 55]] as const) {
        const want = projectPlanPoint(x, y, FRAME, z);
        const got = layer.pixelOf(x, y, z);
        worst = Math.max(worst, Math.hypot(got.x - want.x, got.y - want.y));
      }
      expect(worst).toBeLessThan(0.5);
    } finally {
      layer.dispose();
    }
  });

  it("draws the mesh into the canvas", async () => {
    const element = canvas();
    const layer = await createHeroLayer(element, {
      frame: FRAME, rot: 0, plan: PLAN,
      viewport: { pxW: SIZE.w, pxH: SIZE.h, dpr: 1 },
      props: PROPS, tone: "#c9d2dd",
    });
    try {
      expect(layer.info.triangles).toBeGreaterThan(0);
      expect(layer.info.calls).toBeGreaterThan(0);

      // Pixels, not just draw calls: the canvas must actually be painted. A
      // freshly cleared buffer is all zero alpha; a drawn mesh is not.
      const gl = element.getContext("webgl2")!;
      const pixels = new Uint8Array(element.width * element.height * 4);
      gl.readPixels(0, 0, element.width, element.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let painted = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) painted += 1;
      expect(painted).toBeGreaterThan(500);
    } finally {
      layer.dispose();
    }
  });

  it("draws nothing for a model this chunk does not ship", async () => {
    const element = canvas();
    const layer = await createHeroLayer(element, {
      frame: FRAME, rot: 0, plan: PLAN,
      viewport: { pxW: SIZE.w, pxH: SIZE.h, dpr: 1 },
      props: [{ id: "ghost", model: "not-shipped", x: 200, y: 150, w: 200, h: 90 }],
      tone: "#c9d2dd",
    });
    try {
      // No model, no mesh, no throw — the SVG keeps drawing the piece, which is
      // the whole fallback contract.
      expect(layer.info.triangles).toBe(0);
    } finally {
      layer.dispose();
    }
  });
});
