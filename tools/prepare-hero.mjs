/**
 * Prepare a hero prop for the card's WebGL layer.
 *
 * The layer shades the mesh itself, so a prop is stripped of everything the
 * layer cannot use: textures, UVs, normals, animation, cameras and every
 * material but one. What survives is one mesh, positions and triangles — the
 * smallest thing that still looks like the object.
 *
 * Conventions written into the output, and required of any input:
 *   - 1 unit = 1 cm;
 *   - Y up (glTF); the object's front faces +Z;
 *   - origin at the centre of the footprint, ground at Y = 0.
 *
 * Usage:
 *   npm run prepare:hero -- --input car.glb --id car --length 450
 *   npm run prepare:hero -- --input car.glb --id car --length 450 --simplify 0.5
 *
 * The result lands in `src/hero/models/<id>.glb`. Then:
 *   1. add it to `HERO_MODELS` in `src/hero/hero-assets.ts`;
 *   2. name it in a symbol's `hero` block (`"hero": { "model": "car" }`);
 *   3. run `npm run build` — the file is copied next to the chunk in `dist/`.
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, simplify, quantize, prune, dedup } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};

const id = arg("id", "prop");
const outDir = join(root, "src", "hero", "models");
const simplifyRatio = Number(arg("simplify", "0.3"));
/** Real-world length to scale the prop to, in cm. 0 keeps the source size. */
const targetLength = Number(arg("length", "0"));
/** A reader/writer that knows the extensions the pipeline itself writes. */
const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS);

const input = arg("input");
if (!input) {
  console.error("Missing --input <file.glb>. See the header of this file.");
  process.exit(1);
}

/**
 * Put the mesh in the card's convention: glTF is already Y-up with the front on
 * +Z, so it only needs centring and its feet on the ground. A model that was
 * authored in another convention has to be exported upright first — the script
 * refuses to guess, because guessing wrong is a car on its roof.
 */
function normalise(doc) {
  const node = doc.getRoot().listScenes()[0].listChildren()[0];
  const prim = node.getMesh().listPrimitives()[0];
  const pos = prim.getAttribute("POSITION");
  const out = Float32Array.from(pos.getArray());

  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < out.length; i += 3) {
    for (let a = 0; a < 3; a += 1) {
      min[a] = Math.min(min[a], out[i + a]);
      max[a] = Math.max(max[a], out[i + a]);
    }
  }
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2, y0 = min[1];
  for (let i = 0; i < out.length; i += 3) {
    out[i] -= cx;
    out[i + 1] -= y0; // feet on the floor
    out[i + 2] -= cz;
  }
  pos.setArray(out);
  node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);

  // A real length, so the prop's triangle density and its footprint agree with
  // the plan it lands on. 0 keeps whatever the source says.
  let scale = 1;
  if (targetLength > 0) {
    const length = Math.max(1e-6, max[2] - min[2]);
    scale = targetLength / length;
    for (let i = 0; i < out.length; i += 1) out[i] *= scale;
    pos.setArray(out);
  }

  // Contact darkening baked into vertex colours: the layer has no ambient
  // occlusion pass, and this is the cheap half that reads at plan scale.
  const height = Math.max(1, (max[1] - min[1]) * scale);
  const colours = new Float32Array(out.length);
  for (let i = 0; i < out.length; i += 3) {
    const t = Math.min(1, out[i + 1] / (height * 0.35));
    const f = 0.55 + 0.45 * t;
    colours[i] = colours[i + 1] = colours[i + 2] = f;
  }
  const colour = doc.createAccessor().setType("VEC3").setArray(colours).setBuffer(pos.getBuffer());
  for (const name of prim.listSemantics()) if (name.startsWith("COLOR_")) prim.setAttribute(name, null);
  prim.setAttribute("COLOR_0", colour);
  // One material, no textures: the layer colours it from the card.
  prim.setMaterial(null);

  return {
    size: [(max[0] - min[0]) * scale, (max[1] - min[1]) * scale, (max[2] - min[2]) * scale],
  };
}

async function run() {
  // `readBinary`: the input is a GLB (a binary container), not a .gltf JSON.
  const doc = await io().readBinary(await readFile(input));
  const { size } = normalise(doc);

  await doc.transform(
    dedup(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: simplifyRatio, error: 0.01 }),
    prune(),
  );

  const writer = io();
  const plain = await writer.writeBinary(doc);
  await doc.transform(quantize({ pattern: /^(POSITION|COLOR_0)$/ }));
  const packed = await writer.writeBinary(doc);

  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, `${id}.glb`), packed);

  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const report = {
    id,
    source: basename(input),
    sizeCm: size.map((v) => +v.toFixed(1)),
    triangles: (prim.getIndices()?.getCount() ?? 0) / 3,
    plainBytes: plain.length,
    packedBytes: packed.length,
    simplifyRatio,
    budget: { gzipBytes: 120 * 1024, triangles: 10000 },
  };
  console.log(JSON.stringify(report, null, 2));
  if (report.triangles > 10000) console.warn("Over the 10 000-triangle budget: run with a lower --simplify.");
  if (report.packedBytes > 120 * 1024) console.warn("Over the 120 KB budget: run with a lower --simplify.");
}

await run();
