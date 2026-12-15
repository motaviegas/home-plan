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
  Color,
  DirectionalLight,
  DoubleSide,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { orbitBasis, ORBIT_FOV, type OrbitState } from "./orbit";
import type { WebglPrism, WebglScene } from "./scene";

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
  scene.add(new AmbientLight(0xffffff, 1.1));

  let opaque: Mesh | undefined;
  let glass: Mesh | undefined;
  let info = { calls: 0, triangles: 0 };

  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const glassMaterial = new MeshLambertMaterial({
    vertexColors: true,
    side: DoubleSide,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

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

  function drop(mesh: Mesh | undefined): void {
    if (!mesh) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
  }

  function setScene(next: WebglScene): void {
    drop(opaque);
    drop(glass);
    opaque = undefined;
    glass = undefined;
    const solid = geometryOf(next.prisms.filter((p) => !p.glass));
    const panes = geometryOf(next.prisms.filter((p) => p.glass));
    if (solid) {
      opaque = new Mesh(solid, material);
      scene.add(opaque);
    }
    if (panes) {
      glass = new Mesh(panes, glassMaterial);
      scene.add(glass);
    }
    info = {
      calls: (opaque ? 1 : 0) + (glass ? 1 : 0),
      triangles: (solid ? solid.getAttribute("position").count / 3 : 0) + (panes ? panes.getAttribute("position").count / 3 : 0),
    };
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
      return { x: ((v.x + 1) / 2) * options.viewport.pxW, y: ((1 - v.y) / 2) * options.viewport.pxH };
    },
    dispose() {
      drop(opaque);
      drop(glass);
      opaque = undefined;
      glass = undefined;
      material.dispose();
      glassMaterial.dispose();
      renderer.dispose();
    },
    get info() {
      return info;
    },
  };
}
