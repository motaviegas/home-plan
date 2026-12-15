import { defineConfig } from "vite";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { transform } from "esbuild";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * The second build: `dist/home-plan-hero.js`, the lazily loaded WebGL layer.
 *
 * Its own build for two reasons. In lib mode a dynamic import would get a
 * hashed chunk name, and the card has to ask for one stable file; and this
 * chunk must never share code with the card's bundle, so the two cannot
 * accidentally merge.
 *
 * `emptyOutDir: false` because it runs after the main build, which empties the
 * folder (see the `build` script in package.json).
 */
export default defineConfig({
  plugins: [
    {
      name: "home-plan-hero-assets",
      async writeBundle() {
        // 1. The prepared models, next to the chunk. A plain relative URL works
        //    in dev, in the browser tests and in a HACS install, and nothing is
        //    inlined into the bundle.
        const from = join(here, "src", "hero", "models");
        const to = join(here, "dist", "models");
        await mkdir(to, { recursive: true });
        await cp(from, to, { recursive: true });

        // 2. One real minification pass. This project's Vite output keeps every
        //    newline and indent (`build.minify: "esbuild"` shortens names and
        //    folds syntax, but the whitespace survives — the card's own bundle
        //    is the same 37k-line shape), which costs 40 % of this chunk's bytes
        //    for nothing. Measured: 1 050 KB → 639 KB raw, and the gzip that
        //    matters to the 225 KB budget follows. `legalComments: "inline"`
        //    keeps three.js's MIT notice in the shipped file.
        const out = join(here, "dist", "home-plan-hero.js");
        const code = await readFile(out, "utf8");
        const minified = await transform(code, {
          minify: true,
          format: "esm",
          target: "es2021",
          legalComments: "inline",
        });
        await writeFile(out, minified.code);
      },
    },
  ],
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: "src/hero/index.ts",
      formats: ["es"],
      fileName: () => "home-plan-hero.js",
    },
    minify: "esbuild",
    target: "es2021",
  },
});
