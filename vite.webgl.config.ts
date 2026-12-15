import { defineConfig } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { transform } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * The third build: `dist/home-plan-webgl.js`, the lazily loaded WebGL 3D
 * renderer.
 *
 * Its own build for the same two reasons as the hero chunk: in lib mode a
 * dynamic import would get a hashed name, and the card has to ask for one
 * stable file; and this chunk must never share code with the card's bundle, so
 * three.js cannot merge into it.
 *
 * `emptyOutDir: false` because it runs after the main build, which empties the
 * folder (see the `build` script in package.json).
 */
export default defineConfig({
  plugins: [
    {
      name: "home-plan-webgl-minify",
      async writeBundle() {
        // One real minification pass: the project's Vite output keeps every
        // newline and indent, which costs ~40 % of this chunk's bytes for
        // nothing. `legalComments: "inline"` keeps three.js's MIT notice.
        const out = join(here, "dist", "home-plan-webgl.js");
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
      entry: "src/webgl3d/index.ts",
      formats: ["es"],
      fileName: () => "home-plan-webgl.js",
    },
    minify: "esbuild",
    target: "es2021",
  },
});
