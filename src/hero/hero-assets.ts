/**
 * The models this chunk can draw, by name. One GLB per entry, prepared by
 * `tools/prepare-hero.mjs` (see `docs/hero-props.md`): 1 unit = 1 cm, Y up,
 * front on +Z, origin at the footprint's centre, feet at 0.
 *
 * The file is fetched from next to the chunk — `dist/models/hero-test.glb` sits
 * beside `dist/home-plan-hero.js`, and a HACS install copies both. It is
 * deliberately not an import: Vite turns any asset it can see into either an
 * import URL or, if it is small, base64 inside the chunk. A model inlined that
 * way cost the chunk 12 KB raw / 9 KB gzip for a file the browser would have
 * cached on its own (measured 2026-12-10), and a real prop would be far worse.
 *
 * So the URL is assembled from `import.meta.url` at runtime — which also means
 * it works unchanged under the dev server and in the browser tests, where the
 * module lives in `src/hero/` and the model sits in `src/hero/models/`.
 */
const base = import.meta.url.replace(/[^/]*$/, "");

const modelUrl = (name: string): string => `${base}models/${name}.glb`;

export const HERO_MODELS: Readonly<Record<string, string>> = {
  "hero-test": modelUrl("hero-test"),
};

/** True for a model id this chunk can load; a bad one falls back to the SVG. */
export function isHeroModel(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(HERO_MODELS, id);
}
