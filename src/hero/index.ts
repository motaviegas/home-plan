/**
 * Entry point of `dist/home-plan-hero.js`.
 *
 * The card imports this file lazily, and only when `heroes: true` — see
 * `_loadHeroLayer` in `floorplan-card.ts`. Nothing else in the card may import
 * it, or three.js would land in the main bundle (measured: +210 KB raw in P0).
 */
export { createHeroLayer } from "./hero-layer";
export type { HeroLayerHandle, HeroLayerOptions, HeroViewport } from "./hero-layer";
export type { HeroFrame, HeroPropSpec } from "./hero-geometry";
