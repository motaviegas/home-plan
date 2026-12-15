/**
 * Entry point of `dist/home-plan-webgl.js`.
 *
 * The card imports this file lazily, and only when `renderer: "webgl"` — see
 * `_loadWebglLayer` in `floorplan-card.ts`. Nothing else in the card may import
 * it, or three.js would land in the main bundle.
 */
export { createWebglLayer } from "./layer";
export type { WebglLayerHandle, WebglLayerOptions, WebglViewport } from "./layer";
export type { WebglPrism, WebglScene } from "./scene";
