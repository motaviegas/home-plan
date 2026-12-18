/**
 * The WebGL 3D layer: a three.js canvas that draws the prisms of
 * `scene.ts` with a real perspective camera, lit by one directional light and
 * an ambient fill.
 *
 * It has no animation loop. Nothing moves unless the camera, the scene or the
 * box changes, so an idle dashboard costs no frames. The card owns the canvas
 * node and the orbit state; this file only turns them into pixels.
 *
 * It ships as its own chunk (`dist/home-plan-webgl.js`), fetched only when
 * `renderer: "webgl"` is on and the 3D view is showing, so three.js never
 * lands in the card's own bundle.
 */
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  type Texture,
} from "three";
import { orbitBasis, ORBIT_FOV, type OrbitState } from "./orbit";
import type { WebglFloorImage, WebglPrism, WebglScene } from "./scene";

/** The CSS box the canvas covers, and the device pixel ratio to draw at. */
export interface WebglViewport {
  pxW: number;
  pxH: number;
  dpr: number;
}

export interface WebglLayerOptions {
  scene: WebglScene;
  orbit: OrbitState;
  viewport: WebglViewport;
}

export interface WebglLayerHandle {
  /** A new scene (floor, colours, furniture): rebuild the geometry and draw. */
  setScene(scene: WebglScene): void;
  /** A new camera (orbit, pan, zoom) or box: re-camera and draw. */
  setCamera(orbit: OrbitState, viewport: WebglViewport): void;
  /** Where a plan point lands, in CSS pixels of the canvas. Used by tests. */
  pixelOf(x: number, y: number, z?: number): { x: number; y: number } | null;
  /** Free every GPU resource this layer owns. The canvas itself stays. */
  dispose(): void;
  /** Draw calls and triangles, for the browser test. */
  readonly info: { calls: number; triangles: number };
}

/** A dpr ceiling: the framebuffer, not the triangles, is the cost on a phone. */
const MAX_DPR = 2;
/** Default glass opacity when a prism asks for glass without a number. */
const DEFAULT_GLASS_OPACITY = 0.35;

const clampOpacity = (value: number | undefined, fallback = 1): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
};

export function createWebglLayer(canvas: HTMLCanvasElement, options: WebglLayerOptions): WebglLayerHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(options.viewport.dpr || 1, MAX_DPR));
  renderer.setSize(options.viewport.pxW, options.viewport.pxH, false);

  const scene = new Scene();
  const camera = new PerspectiveCamera(ORBIT_FOV, 1, 0.1, 1e6);
  camera.up.set(0, 0, 1);

  // One light from above and to the side, plus a flat fill: enough to read the
  // walls' faces apart without a shadow map (which would cost a second pass).
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.4, -0.7, 1);
  scene.add(sun);
  const ambient = new AmbientLight(0xffffff, 1.1);
  scene.add(ambient);

  let brightness = 1;
  let meshes: Mesh[] = [];
  let floorMesh: Mesh | undefined;
  let floorTexture: Texture | undefined;
  let imageToken = 0;
  let info = { calls: 0, triangles: 0 };

  const opaqueMaterial = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const translucent = new Map<number, MeshLambertMaterial>();

  function materialFor(opacity: number): MeshLambertMaterial {
    if (opacity >= 0.999) return opaqueMaterial;
    const key = Math.round(opacity * 1000) / 1000;
    let material = translucent.get(key);
    if (!material) {
      material = new MeshLambertMaterial({
        vertexColors: true,
        side: DoubleSide,
        transparent: true,
        opacity: key,
        depthWrite: false,
      });
      translucent.set(key, material);
    }
    return material;
  }

  function geometryOf(prisms: readonly WebglPrism[]): BufferGeometry | undefined {
    if (!prisms.length) return undefined;
    const positions: number[] = [];
    const colors: number[] = [];
    const colour = new Color();
    const push = (x: number, y: number, z: number) => {
      positions.push(x, -y, z);
      colors.push(colour.r, colour.g, colour.b);
    };
    for (const prism of prisms) {
      colour.set(prism.color);
      const n = prism.corners.length;
      if (n < 3) continue;
      // Sides: one quad per edge.
      for (let i = 0; i < n; i++) {
        const a = prism.corners[i]!;
        const b = prism.corners[(i + 1) % n]!;
        push(a[0], a[1], prism.z0);
        push(b[0], b[1], prism.z0);
        push(b[0], b[1], prism.z1);
        push(a[0], a[1], prism.z0);
        push(b[0], b[1], prism.z1);
        push(a[0], a[1], prism.z1);
      }
      // Top and bottom: a fan from the first corner.
      for (let i = 1; i < n - 1; i++) {
        const b = prism.corners[i]!;
        const c = prism.corners[i + 1]!;
        push(prism.corners[0]![0], prism.corners[0]![1], prism.z1);
        push(b[0], b[1], prism.z1);
        push(c[0], c[1], prism.z1);
        push(prism.corners[0]![0], prism.corners[0]![1], prism.z0);
        push(c[0], c[1], prism.z0);
        push(b[0], b[1], prism.z0);
      }
    }
    if (!positions.length) return undefined;
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  function dropGeometry(mesh: Mesh | undefined): void {
    if (!mesh) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
  }

  function clearSceneObjects(): void {
    for (const mesh of meshes) dropGeometry(mesh);
    meshes = [];
    if (floorMesh) {
      scene.remove(floorMesh);
      floorMesh.geometry.dispose();
      (floorMesh.material as MeshBasicMaterial).dispose();
      floorMesh = undefined;
    }
    if (floorTexture) {
      floorTexture.dispose();
      floorTexture = undefined;
    }
  }

  function refreshInfo(): void {
    let triangles = 0;
    for (const mesh of meshes) {
      triangles += mesh.geometry.getAttribute("position").count / 3;
    }
    if (floorMesh) triangles += 2;
    info = { calls: meshes.length + (floorMesh ? 1 : 0), triangles };
  }

  /** Build the quad for a floor image, with the same fit rules as the SVG image. */
  function floorImageGeometry(image: WebglFloorImage, texture: Texture): BufferGeometry {
    const W = image.width;
    const H = image.height;
    const src = texture.image as { width?: number; height?: number } | undefined;
    const iw = src?.width && src.width > 0 ? src.width : W;
    const ih = src?.height && src.height > 0 ? src.height : H;
    const aspect = iw / ih || W / H;
    const canvasAspect = W / H || 1;
    const fit = image.fit ?? "stretch";
    let x0 = 0;
    let x1 = W;
    let y0 = 0;
    let y1 = H;
    let u0 = 0;
    let u1 = 1;
    let v0 = 0;
    let v1 = 1;
    if (fit === "contain") {
      if (aspect > canvasAspect) {
        const dh = W / aspect;
        y0 = (H - dh) / 2;
        y1 = (H + dh) / 2;
      } else {
        const dw = H * aspect;
        x0 = (W - dw) / 2;
        x1 = (W + dw) / 2;
      }
    } else if (fit === "cover") {
      if (aspect > canvasAspect) {
        const frac = canvasAspect / aspect;
        u0 = (1 - frac) / 2;
        u1 = 1 - u0;
      } else {
        const frac = aspect / canvasAspect;
        v0 = (1 - frac) / 2;
        v1 = 1 - v0;
      }
    }
    // Plan (x, y) maps to world (x, -y, z); v=1 is the top of the image.
    const z = 0.15;
    const positions = [
      x0, -y0, z, x0, -y1, z, x1, -y1, z,
      x0, -y0, z, x1, -y1, z, x1, -y0, z,
    ];
    const uvs = [u0, v1, u0, v0, u1, v0, u0, v1, u1, v0, u1, v1];
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
    return geometry;
  }

  function loadFloorImage(image: WebglFloorImage, token: number): void {
    const opacity = clampOpacity(image.opacity, 1);
    if (!(opacity > 0) || !image.href || !(image.width > 0) || !(image.height > 0)) return;
    new TextureLoader().load(
      image.href,
      (loaded) => {
        if (token !== imageToken) {
          loaded.dispose();
          return;
        }
        let texture: Texture = loaded as unknown as Texture;
        if (image.invert && typeof document !== "undefined") {
          try {
            const source = texture.image as CanvasImageSource & { width: number; height: number };
            const cv = document.createElement("canvas");
            cv.width = source.width;
            cv.height = source.height;
            const ctx = cv.getContext("2d");
            if (ctx) {
              ctx.filter = "invert(1) hue-rotate(180deg)";
              ctx.drawImage(source, 0, 0);
              const inverted = new CanvasTexture(cv);
              inverted.colorSpace = SRGBColorSpace;
              inverted.needsUpdate = true;
              texture.dispose();
              texture = inverted as unknown as Texture;
            }
          } catch {
            // Keep the unmodified texture if the browser cannot draw it here.
          }
        }
        texture.colorSpace = SRGBColorSpace;
        floorTexture = texture;
        const material = new MeshBasicMaterial({
          map: texture,
          transparent: true,
          opacity,
          side: DoubleSide,
          depthWrite: false,
          toneMapped: false,
        });
        floorMesh = new Mesh(floorImageGeometry(image, texture), material);
        floorMesh.renderOrder = -10;
        scene.add(floorMesh);
        refreshInfo();
        draw();
      },
      undefined,
      () => {
        // A broken or blocked image just leaves the slabs and walls visible.
      }
    );
  }

  function applyLights(): void {
    const level = clampOpacity(brightness, 1);
    sun.intensity = 1.6 * level;
    ambient.intensity = 1.1 * level;
  }

  function setScene(next: WebglScene): void {
    imageToken++;
    clearSceneObjects();
    brightness = next.brightness ?? 1;
    applyLights();

    const buckets = new Map<number, WebglPrism[]>();
    for (const prism of next.prisms) {
      const opacity = clampOpacity(prism.opacity, prism.glass ? DEFAULT_GLASS_OPACITY : 1);
      if (!(opacity > 0)) continue;
      const key = Math.round(opacity * 1000) / 1000;
      const list = buckets.get(key) ?? [];
      list.push(prism);
      buckets.set(key, list);
    }
    for (const [opacity, prisms] of buckets) {
      const geometry = geometryOf(prisms);
      if (!geometry) continue;
      const mesh = new Mesh(geometry, materialFor(opacity));
      mesh.renderOrder = opacity >= 0.999 ? 0 : 1;
      meshes.push(mesh);
      scene.add(mesh);
    }
    refreshInfo();
    if (next.floorImage) loadFloorImage(next.floorImage, imageToken);
    draw();
  }

  let box = { pxW: 0, pxH: 0, dpr: 0 };

  function setCamera(orbit: OrbitState, viewport: WebglViewport): void {
    const aspect = viewport.pxH > 0 ? viewport.pxW / viewport.pxH : 1;
    camera.aspect = aspect;
    camera.fov = ORBIT_FOV;
    camera.near = Math.max(0.1, orbit.radius * 0.001);
    camera.far = orbit.radius * 20;
    const { position, target } = orbitBasis(orbit);
    camera.position.set(position[0], position[1], position[2]);
    camera.up.set(0, 0, 1);
    camera.lookAt(new Vector3(target[0], target[1], target[2]));
    camera.updateProjectionMatrix();
    // Resizing reallocates the framebuffer, so only do it when the box really
    // changed: an orbit frame keeps the same box and must not pay for it.
    const dpr = Math.min(viewport.dpr || 1, MAX_DPR);
    if (box.pxW !== viewport.pxW || box.pxH !== viewport.pxH || box.dpr !== dpr) {
      box = { pxW: viewport.pxW, pxH: viewport.pxH, dpr };
      renderer.setPixelRatio(dpr);
      renderer.setSize(viewport.pxW, viewport.pxH, false);
    }
    // The light follows the camera's distance, so a zoomed-in plan is lit the
    // same as a whole one.
    sun.position.set(position[0] + orbit.radius * 0.4, position[1] - orbit.radius * 0.7, position[2] + orbit.radius);
    draw();
  }

  function draw(): void {
    renderer.render(scene, camera);
  }

  setScene(options.scene);
  setCamera(options.orbit, options.viewport);

  return {
    setScene,
    setCamera,
    pixelOf(x: number, y: number, z = 0) {
      const v = new Vector3(x, -y, z).project(camera);
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) return null;
      return { x: ((v.x + 1) / 2) * box.pxW, y: ((1 - v.y) / 2) * box.pxH };
    },
    dispose() {
      imageToken++;
      clearSceneObjects();
      opaqueMaterial.dispose();
      for (const material of translucent.values()) material.dispose();
      translucent.clear();
      renderer.dispose();
    },
    get info() {
      return info;
    },
  };
}
