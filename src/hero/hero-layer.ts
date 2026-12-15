/**
 * The hero layer: a WebGL canvas that sits inside the card's `.plan-zoom`
 * wrapper, draws one mesh per placed hero piece, and is drawn on demand.
 *
 * It has no animation loop. Nothing here moves unless the view, the floor, the
 * plan's rotation or a piece changes, so an idle dashboard costs no frames —
 * the P0 spike measured 0.2–0.6 ms per frame with three pieces, and only when
 * something asks for one.
 *
 * Everything in projected-canvas units comes from `hero-geometry.ts`; this file
 * only turns those units into a camera, a renderer and meshes.
 */
import {
  WebGLRenderer, Scene, OrthographicCamera, Vector3, Box3, Group,
  MeshBasicMaterial, Color, SRGBColorSpace, type Object3D, type Mesh,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  HERO_PX_PER_UNIT, centrePlanPoint, heroScale, projectedCanvasSize, rotatePlanPoint, worldOf,
  type HeroFrame, type HeroPropSpec,
} from "./hero-geometry";
import { HERO_MODELS, isHeroModel } from "./hero-assets";

/** The CSS box the canvas covers, and the device pixel ratio to draw at. */
export interface HeroViewport {
  pxW: number;
  pxH: number;
  dpr: number;
}

export interface HeroLayerOptions {
  /** The frame the card is drawing: already turned by `rot`. */
  frame: HeroFrame;
  /** The viewer's turn in degrees; pieces are placed in the turned frame. */
  rot: number;
  /** The plan's own width and height, before the turn. */
  plan: { w: number; h: number };
  viewport: HeroViewport;
  props: HeroPropSpec[];
  /** Flat tone for pieces that do not name their own. */
  tone: string;
}

export interface HeroLayerHandle {
  /** Re-render the current scene with the current camera. */
  draw(): void;
  /** A new frame (rotation, floor, wall height) or box: re-camera and redraw. */
  setFrame(frame: HeroFrame, rot: number, viewport: HeroViewport): void;
  /** Where a plan point lands, in CSS pixels of the canvas. Used by tests. */
  pixelOf(x: number, y: number, z?: number): { x: number; y: number };
  /** Free every GPU resource this layer owns. The canvas itself stays. */
  dispose(): void;
  /** Draw calls, triangles and memory, for the browser test and the bench. */
  readonly info: { calls: number; triangles: number; geometries: number; textures: number };
}

/** A dpr ceiling: the P0 numbers show the framebuffer, not the triangles, is the cost. */
const MAX_DPR = 2;

export async function createHeroLayer(
  canvas: HTMLCanvasElement,
  opts: HeroLayerOptions
): Promise<HeroLayerHandle> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearAlpha(0);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 100000);
  camera.up.set(0, 0, 1);

  let frame = opts.frame;
  let viewport = opts.viewport;
  let rot = opts.rot;
  const plan = opts.plan;

  /** Point the camera at the canvas centre, from the card's own viewing corner. */
  function applyView(): void {
    const size = projectedCanvasSize(frame);
    const halfW = size.w / (2 * HERO_PX_PER_UNIT);
    const halfH = size.h / (2 * HERO_PX_PER_UNIT);
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    const centre = centrePlanPoint(frame);
    const target = new Vector3(...worldOf(centre.x, centre.y, 0));
    camera.position.copy(target).add(new Vector3(1, -1, 1).normalize().multiplyScalar(20000));
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const dpr = Math.max(0.5, Math.min(viewport.dpr, MAX_DPR));
    renderer.setPixelRatio(dpr);
    // `false`: the CSS box is the card's business, not the renderer's.
    renderer.setSize(viewport.pxW, viewport.pxH, false);
  }
  applyView();

  const loader = new GLTFLoader();
  const templates = new Map<string, Object3D>();

  /** One load per model, cloned per piece: three pieces never fetch three times. */
  async function template(modelId: string): Promise<Object3D | null> {
    if (templates.has(modelId)) return templates.get(modelId)!;
    const url = HERO_MODELS[modelId];
    if (!url) return null;
    const gltf = await loader.loadAsync(url);
    templates.set(modelId, gltf.scene);
    return gltf.scene;
  }

  /** The placed pieces, with what a turn needs to re-place them. */
  const pivots: Array<{ pivot: Group; spec: HeroPropSpec }> = [];

  /** Put every piece where the card's current turn draws it. */
  function applyPlacement(): void {
    for (const { pivot, spec } of pivots) {
      const r = rotatePlanPoint(spec.x, spec.y, plan.w, plan.h, rot);
      const [wx, wy] = worldOf(r.x, r.y, 0);
      pivot.position.set(wx, wy, 0);
      pivot.rotation.z = -(((spec.angle ?? 0) + rot) * Math.PI) / 180;
    }
  }

  for (const prop of opts.props) {
    if (!isHeroModel(prop.model)) continue; // unknown id: the SVG keeps drawing it
    const source = await template(prop.model);
    if (!source) continue;

    // glTF is Y-up with the front on +Z. A +90° turn on x stands the model up in
    // the card's z-up world and leaves the front facing the viewer (plan +y),
    // which is the convention `prepare-hero.mjs` writes.
    const model = source.clone(true);
    model.rotation.x = Math.PI / 2;

    const box = new Box3().setFromObject(model);
    const nativeW = Math.max(1e-6, box.max.x - box.min.x);
    const nativeD = Math.max(1e-6, box.max.y - box.min.y);
    // ONE factor for the whole mesh: a hero piece resizes, it never stretches.
    const scale = heroScale({ w: prop.w, h: prop.h }, { w: nativeW, d: nativeD });
    model.scale.setScalar(scale);

    const tone = new Color(prop.color ?? opts.tone);
    model.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      // Flat, unlit: P1 draws the silhouette and the baked contact darkening.
      // Light, shadow and the theme arrive in P2.
      const hasColour = !!mesh.geometry?.getAttribute?.("color");
      const previous = mesh.material;
      mesh.material = new MeshBasicMaterial({ color: tone, vertexColors: hasColour });
      if (Array.isArray(previous)) previous.forEach((m) => m.dispose());
      else previous?.dispose?.();
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    });

    // The plan's own rotation is a turn about +z. The pivot keeps that separate
    // from the model's upright turn, so neither has to think about the other.
    const pivot = new Group();
    pivot.add(model);
    scene.add(pivot);
    pivots.push({ pivot, spec: prop });
  }
  applyPlacement();

  function draw(): void {
    renderer.render(scene, camera);
  }
  draw();

  return {
    draw,
    setFrame(nextFrame: HeroFrame, nextRot: number, nextViewport: HeroViewport) {
      frame = nextFrame;
      viewport = nextViewport;
      rot = nextRot;
      applyView();
      applyPlacement();
      draw();
    },
    pixelOf(x: number, y: number, z = 0) {
      const v = new Vector3(...worldOf(x, y, z)).project(camera);
      return { x: ((v.x + 1) / 2) * viewport.pxW, y: ((1 - v.y) / 2) * viewport.pxH };
    },
    dispose() {
      scene.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        const m = mesh.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m?.dispose();
      });
      scene.clear();
      templates.clear();
      pivots.length = 0;
      // The canvas belongs to the card; only the context is ours to release.
      renderer.dispose();
      renderer.forceContextLoss();
    },
    get info() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    },
  };
}
