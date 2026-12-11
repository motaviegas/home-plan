/** Standing opening panels, using the same travel and mirrors as the 2D symbols. */
import { windowPanes } from "./window-panes";
import type { Opening } from "./types";
import { cssColor, cssColorOr, cssNumber } from "./css-safe";
import {
  WALL_THICKNESS, openingMotion, openingSash, openingSashSpan, openingIsGlazed, sliderStyleOf,
  openingIsSkylight, openingIsPassage, skylightWidth, type OpeningStyle,
} from "./render";
import { SKIN_ACCENT } from "./skins";
import { openingTop, openingSill, type IsoSolid, type Pt } from "./projection";

/** How far a tilted sash leans in the 3D view (issue #409), in radians. */
export const TILT_VIEW_ANGLE = Math.PI / 8;

/**
 * How thick a door's leaf stands in the 3D view, in plan units (cm). A leaf
 * drawn as a plane is invisible edge-on and reads as a patch of wall when it
 * is shut in its frame; a slab has faces to shade and an edge to outline.
 */
export const DOOR_LEAF_THICKNESS = 4;

/**
 * How far a shut door's leaf stands off its frame in the 3D view, in radians.
 * Exactly shut, a wall-coloured leaf lies in the wall it was cut from and
 * reads as a patch of wall rather than as a door; a little open, it reads as
 * a leaf from every corner. The angle grows from here to 90° as the door
 * opens, so the entity's travel still drives it — the 2D plan is untouched.
 */
export const DOOR_AJAR_ANGLE = (Math.PI * 25) / 180;

export function openingSolids(
  o: Opening,
  style: OpeningStyle,
  map: (x: number, y: number) => Pt,
  height: number,
): IsoSolid[] {
  if (!(height > 0) || !(o.length > 0)) return [];
  if (openingIsSkylight(o)) return skylightSolids(o, style, map, height);
  const out: IsoSolid[] = [];
  const half = o.length / 2;
  const z0 = o.type === "window" ? height * openingSill(o) : 0;
  const z1 = openingTop(o, height);
  const clamp = (v: unknown) => Math.max(0, Math.min(1, cssNumber(v, 0)));
  const amount = clamp(style.amount ?? (style.open === false ? 0 : 1));
  const amount2 = style.second ? clamp(style.second.amount) : amount;
  const tone = (a: number, active: boolean | undefined, accent = style.accent) =>
    cssColorOr(active ? accent : a === 0 ? cssColor(style.inactive) ?? style.color : style.color, SKIN_ACCENT);
  const color = tone(amount, style.active);
  const color2 = style.second ? tone(amount2, style.second.active) : color;
  const glazed = openingIsGlazed(o);
  const rad = o.angle * Math.PI / 180;
  const at = (x: number, y: number): Pt => {
    x *= o.flipH ? -1 : 1;
    y *= o.flipV ? -1 : 1;
    return map(o.x + x * Math.cos(rad) - y * Math.sin(rad), o.y + x * Math.sin(rad) + y * Math.cos(rad));
  };
  /** The infill layers a door's `panels` describe, bottom to top, with their shares. */
  const infill = (bottom: number, top: number) => {
    const panels = o.type === "door" && Array.isArray(o.panels) ? o.panels.slice(0, 8) : [];
    const weights = panels.map(p => typeof p?.height === "number" && Number.isFinite(p.height) && p.height > 0 ? p.height : 1);
    const total = weights.reduce((a, b) => a + b, 0);
    let z = bottom;
    return panels.map((p, i) => {
      const next = z + (top - bottom) * weights[i]! / total;
      const layer = { z0: z, z1: next, glazed: p?.material === "glass" };
      z = next;
      return layer;
    });
  };
  const pane = (
    x1: number, y1: number, x2: number, y2: number,
    paint = color, bottom = z0, top = z1, glass = glazed, subdivide = true,
  ) => {
    if (top <= bottom) return;
    const panels = subdivide ? infill(bottom, top) : [];
    if (panels.length) {
      for (const p of panels) out.push({ kind: "panel", id: o.id, base: [at(x1, y1), at(x2, y2)],
        z0: p.z0, z1: p.z1, color: paint, glazed: p.glazed, framed: true });
    } else out.push({ kind: "panel", id: o.id, base: [at(x1, y1), at(x2, y2)], z0: bottom, z1: top, color: paint, glazed: glass });
  };
  /**
   * A hinged leaf, as a slab of {@link DOOR_LEAF_THICKNESS}. Its footprint is
   * the leaf line, thickened across it, so the leaf has a face and an edge to
   * shade instead of being a plane a viewer sees edge-on.
   */
  const leaf = (
    x1: number, y1: number, x2: number, y2: number,
    paint = color, bottom = z0, top = z1, glass = glazed, subdivide = true,
  ) => {
    if (top <= bottom) return;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const t = len > 1e-6 ? DOOR_LEAF_THICKNESS / 2 : 0;
    const nx = len > 1e-6 ? (-dy / len) * t : 0;
    const ny = len > 1e-6 ? (dx / len) * t : 0;
    const base = [at(x1 + nx, y1 + ny), at(x2 + nx, y2 + ny), at(x2 - nx, y2 - ny), at(x1 - nx, y1 - ny)];
    const panels = subdivide ? infill(bottom, top) : [];
    if (panels.length) {
      for (const p of panels) out.push({ kind: "leaf", id: o.id, base, z0: p.z0, z1: p.z1,
        color: paint, glazed: p.glazed });
    } else out.push({ kind: "leaf", id: o.id, base, z0: bottom, z1: top, color: paint, glazed: glass });
  };
  const swing = (left: number, right: number, width: number, a: number, b: number,
    paint = color, paint2 = color2, side = -1, glass = glazed, offset = 0, subdivide = true, slab = false) => {
    // A door's own leaf is a slab; a window sash, a shutter and a sliding
    // panel stay flat panes, as the flat symbol draws them.
    const draw = slab ? leaf : pane;
    // A shut door keeps a readable angle instead of lying flat in the wall.
    const angle = (v: number) => slab
      ? DOOR_AJAR_ANGLE + v * (Math.PI / 2 - DOOR_AJAR_ANGLE)
      : v * Math.PI / 2;
    const ra = angle(a);
    draw(left, offset, left + width * Math.cos(ra), offset + side * width * Math.sin(ra), paint, z0, z1, glass, subdivide);
    if (right > left) {
      const rb = angle(b);
      draw(right, offset, right - width * Math.cos(rb), offset + side * width * Math.sin(rb), paint2, z0, z1, glass, subdivide);
    }
  };

  // The standing gap remains a keyboard/pointer target even with every panel open.
  out.push({ kind: "opening-hit", id: o.id, base: [at(-half, 0), at(half, 0)], z0, z1 });
  // A passage (issue #309) is the gap alone: the wall is cut for it as for a
  // door, and nothing stands in it but its shutter, when it has one.
  const motion = openingIsPassage(o) ? undefined : openingMotion(o);
  const panes = windowPanes(o);
  if (panes.length) {
    const total = panes.reduce((n, p) => n + p.height!, 0);
    let bottom = z0;
    panes.forEach((p, i) => {
      const h = (z1 - z0) * p.height! / total;
      const top = bottom + h;
      const state = style.panes?.[i];
      const a = p.motion === "fixed" ? 0 : clamp(state?.amount ?? amount);
      const paint = tone(a, state?.active ?? (p.motion !== "fixed" && style.active));
      const shift = p.motion === "slide-up" ? Math.min(h, z1 - top) * a
        : p.motion === "slide-down" ? -Math.min(h, bottom - z0) * a : 0;
      if (p.motion === "awning") {
        const angle = a * (state?.positionAware ? Math.PI / 2 : Math.PI / 6);
        const low = top - h * Math.cos(angle);
        const reach = h * Math.sin(angle);
        const left = at(-half, -reach), right = at(half, -reach);
        out.push({ kind: "panel", id: o.id, base: [left, right], z0: low, z1: top, color: paint, glazed,
          vertices: [{ ...left, z: low }, { ...right, z: low },
            { ...at(half, 0), z: top }, { ...at(-half, 0), z: top }] });
      } else if (p.motion === "swing") {
        const angle = a * Math.PI / 2;
        pane(-half, 0, -half + o.length * Math.cos(angle), -o.length * Math.sin(angle), paint, bottom, top);
      } else {
        const track = p.motion === "slide-up" || p.motion === "slide-down" ? -2 : 0;
        pane(-half, track, half, track, paint, bottom + shift, top + shift);
      }
      bottom = top;
    });
  } else if (motion === "swing") {
    const two = openingSash(o) === "double";
    const width = two ? half : o.length * openingSashSpan(o);
    const lean = o.type === "window" ? clamp(style.tilt) : 0;
    if (lean > 0) {
      // Tilted (issue #409): the first leaf stays hinged along its sill and
      // its head leans in toward the side it would swing to. The angle is
      // larger than a real tilt so it reads at plan scale.
      const t = lean * TILT_VIEW_ANGLE;
      const reach = (z1 - z0) * Math.sin(t);
      const top = z0 + (z1 - z0) * Math.cos(t);
      const a = at(-half, 0);
      const b = at(-half + width, 0);
      out.push({ kind: "panel", id: o.id, base: [a, b], z0, z1: top, color, glazed,
        vertices: [{ ...a, z: z0 }, { ...b, z: z0 },
          { ...at(-half + width, -reach), z: top }, { ...at(-half, -reach), z: top }] });
      if (two) {
        const rb = amount2 * Math.PI / 2;
        pane(half, 0, half - width * Math.cos(rb), -width * Math.sin(rb), color2);
      }
    } else {
      swing(-half, two ? half : -half, width, amount, amount2, color, color2, -1, glazed, 0, true, o.type === "door");
    }
    if (!two && width < o.length) pane(-half + width, 0, half, 0, cssColor(style.color), z0, z1, true);
  } else if (motion === "fixed") {
    (o.type === "door" ? leaf : pane)(-half, 0, half, 0, cssColor(style.color));
  } else if (motion === "roll") {
    pane(-half, 0, half, 0, color, z0 + (z1 - z0) * amount, z1, false);
  } else if (motion === "awning") {
    const angle = amount * (style.positionAware ? Math.PI / 2 : Math.PI / 6);
    const reach = (z1 - z0) * Math.sin(angle);
    const bottom = z1 - (z1 - z0) * Math.cos(angle);
    const a = at(-half, -reach);
    const b = at(half, -reach);
    out.push({ kind: "panel", id: o.id, base: [a, b], z0: bottom, z1, color, glazed,
      vertices: [{ ...a, z: bottom }, { ...b, z: bottom },
        { ...at(half, 0), z: z1 }, { ...at(-half, 0), z: z1 }] });
  } else if (motion === "slide") {
    const slider = sliderStyleOf(o);
    const q = half / 2;
    const off = 1.75;
    if (slider === "bypass") {
      pane(-half, off, 0, off, cssColor(style.color));
      pane(-half * amount, -off, half - half * amount, -off);
    } else if (slider === "biparting") {
      pane(-half - half * amount, 0, -half * amount, 0);
      pane(half * amount2, 0, half + half * amount2, 0, color2);
    } else if (slider === "biparting-bypass") {
      pane(-half, off, -q, off, cssColor(style.color));
      pane(q, off, half, off, cssColor(style.color));
      pane(-q - q * amount, -off, -q * amount, -off);
      pane(q * amount2, -off, q + q * amount2, -off, color2);
    } else if (slider === "converging") {
      pane(-half + q * amount, off, q * amount, off);
      pane(-q * amount2, -off, half - q * amount2, -off, color2);
    } else {
      pane(-half + o.length * amount, 0, half + o.length * amount, 0);
    }
  }

  // External shutters retain their independent sensor state and cover the glass.
  if (style.shutter) {
    const shutter = style.shutter;
    const a = clamp(shutter.amount);
    const b = shutter.second ? clamp(shutter.second.amount) : a;
    const paint = tone(a, shutter.active, shutter.accent ?? style.accent);
    const paint2 = shutter.second ? tone(b, shutter.second.active, shutter.accent ?? style.accent) : paint;
    if (shutter.style === "swing") {
      const side = shutter.flip ? -1 : 1;
      swing(-half, half, half, a, b, paint, paint2, side, false, side * ((WALL_THICKNESS + 4) / 2 + 1.5), false);
    } else {
      pane(-half, 2, half, 2, paint, z0 + (z1 - z0) * a, z1, false, false);
    }
  }
  for (const solid of out) if (solid.kind === "panel") solid.frameColor = cssColor(o.frameColor);
  return out;
}

/**
 * A roof window in the standing view: a pane lying in the roof plane at the
 * wall tops, hinged along its head, tilting up and out as its sash opens.
 *
 * The one opening whose flat symbol is not a gap in a wall, so nothing here
 * cuts anything — {@link wallSolids} skips it — and the one that has a
 * second plan dimension, its `width` across its `length`. From above the
 * sash is the rectangle it is; the flat view's foreshortening was the
 * honest picture from below, and this is the honest one from a corner.
 *
 * Its blind, when it has one, is drawn as a flat panel just under the glass,
 * covering the aperture from the hinge edge as far as the cover reports —
 * the skylight's blind is the one shutter in the plan seen face-on, so its
 * half-way positions are drawn as half-way, the same as in the flat view.
 *
 * Painted with the footprint's own depth key, which is right: any wall that
 * could overlap it on screen stands nearer the far corner than the roof
 * plane it sits in, so it is drawn later and reads as above them, which it is.
 */
/** How far a roof window's sash tilts out of the roof plane when fully open. */
export const SKYLIGHT_MAX_TILT = Math.PI / 3;

function skylightSolids(
  o: Opening,
  style: OpeningStyle,
  map: (x: number, y: number) => Pt,
  height: number,
): IsoSolid[] {
  const half = o.length / 2;
  const halfW = skylightWidth(o) / 2;
  if (!(halfW > 0)) return [];
  const clamp = (v: unknown) => Math.max(0, Math.min(1, cssNumber(v, 0)));
  const amount = clamp(style.amount ?? (style.open === false ? 0 : 1));
  const tone = (a: number, active: boolean | undefined, accent = style.accent) =>
    cssColorOr(active ? accent : a === 0 ? cssColor(style.inactive) ?? style.color : style.color, SKIN_ACCENT);
  const rad = o.angle * Math.PI / 180;
  // Local x runs along the length, local y across the width; the head — the
  // hinge — is the −y edge, and `flipV` hangs it from the other one, exactly
  // as the flat symbol does.
  const at = (x: number, y: number): Pt => {
    x *= o.flipH ? -1 : 1;
    y *= o.flipV ? -1 : 1;
    return map(o.x + x * Math.cos(rad) - y * Math.sin(rad), o.y + x * Math.sin(rad) + y * Math.cos(rad));
  };
  const flat = (y0: number, y1: number) =>
    [at(-half, y0), at(half, y0), at(half, y1), at(-half, y1)];
  const base = flat(-halfW, halfW);
  const out: IsoSolid[] = [];
  // The whole aperture stays the target, however far the sash has tilted.
  out.push({ kind: "opening-hit", id: o.id, base, z0: height, z1: height,
    vertices: base.map((p) => ({ ...p, z: height })) });
  if (style.shutter) {
    const a = clamp(style.shutter.amount);
    const covered = halfW * 2 * (1 - a);
    if (covered > 0) {
      const blind = flat(-halfW, -halfW + covered);
      out.push({ kind: "panel", id: o.id, base, z0: height, z1: height,
        color: tone(a, style.shutter.active, style.shutter.accent ?? style.accent), glazed: false,
        vertices: blind.map((p) => ({ ...p, z: height })) });
    }
  }
  // Hinged at the head: the free edge lifts out of the roof plane and
  // travels back toward the hinge as it does, the awning's motion turned
  // one axis further round. Fully open is 60°, and the number is chosen by
  // the camera rather than by the hardware: under the 30° isometric a sash
  // hung from its far edge tilts *away* from the viewer, and at 45° it is
  // seen exactly edge-on — the sliver the flat view draws on purpose, and
  // here indistinguishable from shut. 60° shows the back of an open sash
  // from every corner, and stays short of upright, where it read as a piece
  // of wall that had lost its way.
  const tilt = amount * SKYLIGHT_MAX_TILT;
  const w = halfW * 2;
  const freeY = -halfW + w * Math.cos(tilt);
  const freeZ = height + w * Math.sin(tilt);
  const [hingeA, hingeB] = [at(-half, -halfW), at(half, -halfW)];
  const [freeB, freeA] = [at(half, freeY), at(-half, freeY)];
  out.push({ kind: "panel", id: o.id, base, z0: height, z1: freeZ,
    color: tone(amount, style.active), glazed: openingIsGlazed(o),
    vertices: [{ ...hingeA, z: height }, { ...hingeB, z: height }, { ...freeB, z: freeZ }, { ...freeA, z: freeZ }] });
  for (const solid of out) if (solid.kind === "panel") solid.frameColor = cssColor(o.frameColor);
  return out;
}
