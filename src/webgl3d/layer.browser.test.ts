/**
 * The WebGL layer, in a real browser: three.js builds the geometry, the
 * camera draws it, and the canvas is not blank. The orbit arithmetic is
 * unit-tested in `orbit.test.ts`; what needs a GPU is that the prisms reach
 * the screen at all.
 */
import { afterEach, describe, expect, it } from "vitest";
import { createWebglLayer } from "./layer";
import { orbitFit } from "./orbit";
import type { WebglScene } from "./scene";

const scene: WebglScene = {
  background: "#ffffff",
  prisms: [
    { corners: [[0, 0], [400, 0], [400, 300], [0, 300]], z0: -2, z1: 0, color: "#e0e0e0" },
    { corners: [[100, 100], [300, 100], [300, 120], [100, 120]], z0: 0, z1: 60, color: "#333333" },
  ],
};

function canvas(): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.style.width = "800px";
  el.style.height = "400px";
  document.body.append(el);
  return el;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the WebGL 3D layer", () => {
  it("builds triangles for the scene and draws them", () => {
    const el = canvas();
    const layer = createWebglLayer(el, {
      scene,
      orbit: orbitFit(400, 300, 60),
      viewport: { pxW: 800, pxH: 400, dpr: 1 },
    });
    expect(layer.info.triangles).toBeGreaterThan(0);
    expect(layer.info.calls).toBeGreaterThan(0);
    // The canvas is not blank: some pixel differs from the transparent clear.
    const ctx = el.getContext("webgl2")!;
    const pixels = new Uint8Array(4 * 800 * 400);
    ctx.readPixels(0, 0, 800, 400, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
    expect(pixels.some((v) => v !== 0)).toBe(true);
    layer.dispose();
  });

  it("projects a plan point to the canvas, and follows a new camera", () => {
    const el = canvas();
    const layer = createWebglLayer(el, {
      scene,
      orbit: orbitFit(400, 300, 60),
      viewport: { pxW: 800, pxH: 400, dpr: 1 },
    });
    // A corner, not the middle: the middle is on the camera's own axis and
    // projects to the centre at every angle.
    const a = layer.pixelOf(0, 0, 0);
    expect(a).not.toBeNull();
    expect(a!.x).toBeGreaterThan(0);
    expect(a!.x).toBeLessThan(800);
    layer.setCamera({ ...orbitFit(400, 300, 60), theta: 1.2 }, { pxW: 800, pxH: 400, dpr: 1 });
    const b = layer.pixelOf(0, 0, 0);
    expect(b!.x).not.toBeCloseTo(a!.x, 1);
    layer.dispose();
  });
});
