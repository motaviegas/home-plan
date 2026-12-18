/**
 * The scene the WebGL layer draws, as plain data.
 *
 * The card builds this from the same floor it draws in SVG — areas, walls and
 * furniture — and the layer turns each prism into triangles. Keeping it a
 * plain list means the geometry rules can be unit-tested without a GPU, and
 * the layer stays a thin translator.
 *
 * A prism is a vertical extrusion of a convex-or-concave footprint: the shape
 * every wall, room slab and `model3d` part already is. No meshes, no textures,
 * no loader — the same bet the SVG renderer makes, with a real camera.
 */

/** One solid: a footprint in plan coordinates, from `z0` up to `z1`. */
export interface WebglPrism {
  /** Footprint corners, in plan coordinates (x right, y down), implicitly closed. */
  corners: [number, number][];
  /** Bottom and top, in canvas units above the floor plane. */
  z0: number;
  z1: number;
  /** CSS colour; the layer parses it with three.js's own `Color`. */
  color: string;
  /** Glass is drawn in its own transparent pass. */
  glass?: boolean;
  /** 0–1, default 1. Values below 1 use the transparent pass. */
  opacity?: number;
}

/** A floor background image drawn over the slabs and under the walls. */
export interface WebglFloorImage {
  href: string;
  /** Plan canvas size, in canvas units. */
  width: number;
  height: number;
  fit?: "stretch" | "contain" | "cover";
  /** 0–1, default 1. */
  opacity?: number;
  /** Invert the image for dark mode, as the SVG floor image does. */
  invert?: boolean;
}

export interface WebglScene {
  prisms: WebglPrism[];
  /** The card's paper colour, so the canvas clears to the same tone. */
  background: string;
  /** Sun dimming factor (0–1), default 1. Scales the scene lights. */
  brightness?: number;
  /** Floor background image, if the floor has one. */
  floorImage?: WebglFloorImage;
}

/** An empty scene, for a floor with nothing on it yet. */
export function emptyScene(background: string): WebglScene {
  return { prisms: [], background };
}

/**
 * A rectangle along a wall segment: the segment's own direction, its thickness
 * across, centred on the line. This is the one shape walls and openings share.
 */
export function segmentPrism(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  z0: number,
  z1: number,
  color: string,
  glass = false,
  opacity?: number
): WebglPrism {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (thickness / 2);
  const ny = (dx / len) * (thickness / 2);
  return {
    corners: [
      [x1 + nx, y1 + ny],
      [x2 + nx, y2 + ny],
      [x2 - nx, y2 - ny],
      [x1 - nx, y1 - ny],
    ],
    z0,
    z1,
    color,
    ...(glass ? { glass: true } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
  };
}

/** A rectangle centred on (x, y), turned by `angle` degrees, `w × h` in plan units. */
export function boxPrism(
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  z0: number,
  z1: number,
  color: string,
  glass = false,
  opacity?: number
): WebglPrism {
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = w / 2;
  const hh = h / 2;
  const corner = (cx: number, cy: number): [number, number] => [
    x + cx * cos - cy * sin,
    y + cx * sin + cy * cos,
  ];
  return {
    corners: [corner(-hw, -hh), corner(hw, -hh), corner(hw, hh), corner(-hw, hh)],
    z0,
    z1,
    color,
    ...(glass ? { glass: true } : {}),
    ...(opacity !== undefined ? { opacity } : {}),
  };
}
