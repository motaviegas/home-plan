/**
 * The WebGL layer, in a real browser: three.js builds the geometry, the
 * camera draws it, and the canvas is not blank. The orbit arithmetic is
 * unit-tested in `orbit.test.ts`; what needs a GPU is that the prisms reach
 * the screen at all.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("draws each translucent opacity in its own pass", () => {
    const el = canvas();
    const layer = createWebglLayer(el, {
      scene: {
        background: "#ffffff",
        prisms: [
          { corners: [[0, 0], [400, 0], [400, 300], [0, 300]], z0: -2, z1: 0, color: "#e0e0e0", opacity: 0.25 },
          { corners: [[100, 100], [300, 100], [300, 120], [100, 120]], z0: 0, z1: 60, color: "#333333", opacity: 0.45 },
          { corners: [[120, 140], [180, 140], [180, 160], [120, 160]], z0: 0, z1: 60, color: "#8ec5ff", glass: true },
        ],
      },
      orbit: orbitFit(400, 300, 60),
      viewport: { pxW: 800, pxH: 400, dpr: 1 },
    });
    // Three different opacities (0.25, 0.45 and the default glass 0.35).
    expect(layer.info.calls).toBe(3);
    layer.dispose();
  });

  it("loads a floor image and draws it before the solids", async () => {
    const el = canvas();
    const layer = createWebglLayer(el, {
      scene: {
        background: "#ffffff",
        prisms: [
          { corners: [[0, 0], [400, 0], [400, 300], [0, 300]], z0: -2, z1: 0, color: "#e0e0e0" },
        ],
        floorImage: {
          href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='20'%3E%3Crect width='40' height='20' fill='red'/%3E%3C/svg%3E",
          width: 400,
          height: 300,
          fit: "contain",
          opacity: 0.5,
        },
      },
      orbit: orbitFit(400, 300, 60),
      viewport: { pxW: 800, pxH: 400, dpr: 1 },
    });
    await vi.waitFor(() => expect(layer.info.calls).toBe(2));
    expect(layer.info.triangles).toBeGreaterThan(12);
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
