/**
 * 3D navigation (`navigation3d`), in the real card: the wheel, the two mouse
 * buttons and two fingers.
 *
 * The arithmetic is unit-tested in plan-gestures.test.ts. What needs a browser
 * is the wiring: which events reach the plan, whether the wheel is consumed,
 * whether a second finger starts a pinch, whether the clamp keeps the picture
 * inside the frame however hard it is dragged, and whether a page scroll is
 * still the page's.
 *
 * Touches are dispatched from the page, as the pan/zoom suite already does:
 * headless Chromium has no touchscreen to drive. A real phone is still needed
 * for two things — how the browser treats the touch claim, and whether
 * WebKit's pointer cancellation arrives when it should. See
 * pintch/platforms.md.
 */
import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "@vitest/browser/context";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { FloorplanCardConfig } from "./types";
import { NAVIGATION_MARGIN_PCT } from "./plan-zoom";

let seq = 0;

function config(extra: Partial<FloorplanCardConfig> = {}): FloorplanCardConfig {
  const n = seq++;
  const floor = {
    id: `ground-${n}`, name: "Ground", walls: [], openings: [], texts: [], furniture: [], trackers: [],
    items: [{ id: `lamp-${n}`, entity: "light.lamp", x: 200, y: 100, tap_action: { action: "toggle" } }],
    areas: [],
  };
  return {
    type: "custom:home-plan-card", width: 400, height: 200, view: "3d", navigation3d: true,
    ...extra,
    floors: [floor, { ...floor, id: `upper-${n}`, name: "Upper" }],
  } as unknown as FloorplanCardConfig;
}

const hass = {
  states: { "light.lamp": { entity_id: "light.lamp", state: "off", attributes: { friendly_name: "Lamp" } } },
  entities: {},
  callService: () => {},
  formatEntityState: (st: { state: string }) => st.state,
} as unknown as FloorplanCard["hass"];

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function mount(extra: Partial<FloorplanCardConfig> = {}) {
  const host = document.createElement("div");
  host.style.width = "800px";
  host.style.height = "400px";
  document.body.append(host);
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.setConfig(config(extra));
  card.hass = hass;
  host.append(card);
  await card.updateComplete;
  const root = card.shadowRoot!;
  // The view eases over 0.4s; the geometry checks read where it lands.
  const still = new CSSStyleSheet();
  still.replaceSync(".plan-zoom { transition: none !important; }");
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, still];
  const plan = () => root.querySelector<HTMLElement>(".plan")!;
  const t = {
    card,
    root,
    plan,
    transform() {
      const m = root.querySelector<HTMLElement>(".plan-zoom")!.style.transform
        .match(/translate\(([-\d.e]+)%, ([-\d.e]+)%\) scale\(([\d.e]+)\)/);
      return { tx: Number(m?.[1] ?? 0), ty: Number(m?.[2] ?? 0), scale: Number(m?.[3] ?? 1) };
    },
    /** The SVG's rotation group, which carries no transform at the configured angle. */
    rotation() {
      return plan().querySelector("svg > g > g")?.getAttribute("transform") ?? "";
    },
    /** The angle in degrees that the rotation group is drawn at (0 when untransformed). */
    rotationAngle() {
      const m = plan().querySelector("svg > g > g")?.getAttribute("transform")?.match(/rotate\(([-\d.e]+)\)/);
      return m ? Number(m[1]) : 0;
    },
    pointer(type: string, id: number, x: number, y: number, extra: Record<string, unknown> = {}) {
      plan().dispatchEvent(new PointerEvent(type, {
        pointerId: id, pointerType: "touch", isPrimary: id === 1, clientX: x, clientY: y,
        bubbles: true, composed: true, cancelable: true, ...extra,
      }));
    },
    wheel(deltaY: number, ctrlKey = false) {
      const r = plan().getBoundingClientRect();
      const ev = new WheelEvent("wheel", {
        deltaY, ctrlKey, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2,
        bubbles: true, composed: true, cancelable: true,
      });
      plan().dispatchEvent(ev);
      return ev;
    },
    /** A mouse press, a move and a release, all on the plan. */
    async drag(dx: number, dy: number, button: 0 | 2 = 2) {
      const r = plan().getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const send = (type: string, cx: number, cy: number, buttons: number) =>
        plan().dispatchEvent(new PointerEvent(type, {
          pointerId: 3, pointerType: "mouse", isPrimary: true, button,
          buttons, clientX: cx, clientY: cy, bubbles: true, composed: true, cancelable: true,
        }));
      send("pointerdown", x, y, button === 2 ? 2 : 1);
      send("pointermove", x + dx, y + dy, button === 2 ? 2 : 1);
      await frame();
      send("pointerup", x + dx, y + dy, 0);
      await card.updateComplete;
      await frame();
    },
  };
  return t;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the wheel", () => {
  it("zooms about the cursor, with no modifier", async () => {
    const t = await mount();
    const ev = t.wheel(-100);
    expect(ev.defaultPrevented).toBe(true);
    await frame();
    await t.card.updateComplete;
    expect(t.transform().scale).toBeGreaterThan(1);
  });

  it("is left to the dashboard when the option is off", async () => {
    const t = await mount({ navigation3d: undefined });
    expect(t.wheel(-100).defaultPrevented).toBe(false);
    await frame();
    expect(t.transform().scale).toBe(1);
  });

  it("is left to the 2D view, which reads at 1x", async () => {
    const t = await mount({ view: "2d" });
    expect(t.wheel(-100).defaultPrevented).toBe(false);
    await frame();
    expect(t.transform().scale).toBe(1);
  });

  it("is not consumed at the ceiling, so the page can still scroll", async () => {
    const t = await mount();
    for (let i = 0; i < 12; i++) {
      const ev = t.wheel(-1000);
      if (!ev.defaultPrevented) return; // reached the ceiling
      await frame();
      await t.card.updateComplete;
    }
    // One more at the top must go through.
    expect(t.wheel(-1000).defaultPrevented).toBe(false);
  });
});

describe("the right button", () => {
  it("moves the picture once there is somewhere to move it", async () => {
    const t = await mount();
    t.wheel(-1000);
    await frame();
    await t.card.updateComplete;
    const before = t.transform();
    expect(before.scale).toBeGreaterThan(1);
    await t.drag(60, 0);
    const after = t.transform();
    expect(after.tx).toBeGreaterThan(before.tx);
    // The clamp still owns the range: never past its own edge (0), never off
    // the far side of the frame (100 * (1 - scale)).
    expect(after.tx).toBeLessThanOrEqual(0);
    expect(after.tx).toBeGreaterThanOrEqual(100 * (1 - after.scale));
    // Moving the picture does not turn the house: it stays at angle 0.
    expect(t.rotationAngle()).toBe(0);
  });

  it("opens no menu on a plan that navigates", async () => {
    const t = await mount();
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    t.plan().dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
  });

  it("does nothing, menu and all, when the option is off", async () => {
    const t = await mount({ navigation3d: undefined });
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    t.plan().dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(false);
    await t.drag(60, 0);
    expect(t.transform()).toEqual({ tx: 0, ty: 0, scale: 1 });
  });
});

describe("dragging with one finger or the left button", () => {
  it("moves the picture in x and y at 1x, with no zoom needed, and does not turn it", async () => {
    const t = await mount();
    expect(t.rotation()).toBe("");
    await t.drag(40, 30, 0);
    const moved = t.transform();
    expect(moved.tx).toBeGreaterThan(0);
    expect(moved.ty).toBeGreaterThan(0);
    expect(moved.scale).toBe(1);
    expect(t.rotationAngle()).toBe(0);
  });

  it("moves with one finger in x and y, and keeps the move after it lifts", async () => {
    const t = await mount();
    const r = t.plan().getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    t.pointer("pointerdown", 1, cx, cy);
    await frame();
    t.pointer("pointermove", 1, cx + 60, cy + 40);
    await frame();
    t.pointer("pointerup", 1, cx + 60, cy + 40);
    await t.card.updateComplete;
    await frame();
    const moved = t.transform();
    expect(moved.tx).toBeGreaterThan(0);
    expect(moved.ty).toBeGreaterThan(0);
    expect(t.rotationAngle()).toBe(0);
    // Committed, not just painted: the next render draws the same view.
    t.card.requestUpdate();
    await t.card.updateComplete;
    expect(t.transform()).toEqual(moved);
  });

  it("moves the picture instead of turning it, even when zoomed", async () => {
    const t = await mount();
    t.wheel(-1000);
    await frame();
    await t.card.updateComplete;
    const before = t.transform();
    expect(before.scale).toBeGreaterThan(1);
    await t.drag(60, 0, 0);
    const after = t.transform();
    expect(after.tx).not.toBe(before.tx);
    expect(after.scale).toBe(before.scale);
    expect(t.rotationAngle()).toBe(0);
  });

  it("does not press a device underneath, and a press that stays put still taps", async () => {
    const t = await mount();
    const calls: unknown[] = [];
    t.card.hass = {
      ...hass,
      callService: () => {
        calls.push(1);
      },
    } as unknown as FloorplanCard["hass"];
    await t.card.updateComplete;
    const lamp = t.root.querySelector<HTMLElement>(".item")!;
    const lr = lamp.getBoundingClientRect();
    const plan = t.plan();
    const send = (type: string, x: number, y: number, buttons: number) =>
      plan.dispatchEvent(new PointerEvent(type, {
        pointerId: 5, pointerType: "mouse", isPrimary: true, button: 0, buttons,
        clientX: x, clientY: y, bubbles: true, composed: true, cancelable: true,
      }));
    send("pointerdown", lr.left + 5, lr.top + 5, 1);
    send("pointermove", lr.left + 5 + lr.width * 2, lr.top + 5, 1);
    await frame();
    send("pointerup", lr.left + 5 + lr.width * 2, lr.top + 5, 0);
    await t.card.updateComplete;
    // The browser sends a click after a drag; the card's own swallow keeps it
    // from reaching the device, the same as a pan does on the 2D plan.
    lamp.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, cancelable: true }));
    await new Promise((res) => setTimeout(res, 300));
    expect(calls).toEqual([]);
    expect(t.transform().tx).toBeGreaterThan(0);
    expect(t.rotationAngle()).toBe(0);

    // A press that does not move is still a tap: no move, the device fires.
    await userEvent.click(lamp);
    await t.card.updateComplete;
    expect(calls).toHaveLength(1);
  });

  it("Escape puts the picture back at the fitted view", async () => {
    const t = await mount();
    await t.drag(60, 40, 0);
    expect(t.transform().tx).not.toBe(0);
    t.plan().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await t.card.updateComplete;
    expect(t.transform()).toEqual({ tx: 0, ty: 0, scale: 1 });
    expect(t.rotation()).toBe("");
  });
});

describe("the free move (the margin navigation allows)", () => {
  it("moves a whole plan, up to half a card past its edge", async () => {
    const t = await mount();
    await t.drag(1000, 1000);
    expect(t.transform()).toEqual({ tx: NAVIGATION_MARGIN_PCT, ty: NAVIGATION_MARGIN_PCT, scale: 1 });
    await t.drag(-1000, -1000);
    expect(t.transform()).toEqual({ tx: -NAVIGATION_MARGIN_PCT, ty: -NAVIGATION_MARGIN_PCT, scale: 1 });
  });

  it("never leaves more than the margin of empty card, however far it is dragged", async () => {
    const t = await mount();
    // Two of these reach the 10x ceiling; the drags then run at the limit.
    for (let i = 0; i < 12; i++) t.wheel(-1000);
    await frame();
    await t.card.updateComplete;
    const scale = t.transform().scale;
    const M = NAVIGATION_MARGIN_PCT;
    for (const [dx, dy] of [[5000, 5000], [-5000, -5000], [5000, -5000], [-5000, 5000]]) {
      await t.drag(dx, dy);
      const v = t.transform();
      expect(v.scale).toBe(scale);
      expect(v.tx).toBeLessThanOrEqual(M);
      expect(v.tx).toBeGreaterThanOrEqual(100 * (1 - scale) - M);
      expect(v.ty).toBeLessThanOrEqual(M);
      expect(v.ty).toBeGreaterThanOrEqual(100 * (1 - scale) - M);
    }
  });

  it("is the whole plan again after Escape", async () => {
    const t = await mount();
    await t.drag(1000, 1000);
    expect(t.transform().tx).toBe(NAVIGATION_MARGIN_PCT);
    t.plan().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await t.card.updateComplete;
    expect(t.transform()).toEqual({ tx: 0, ty: 0, scale: 1 });
  });
});

describe("the buttons", () => {
  it("appear with the option, because a gesture with no way back is a trap", async () => {
    const off = await mount({ navigation3d: undefined });
    expect(off.root.querySelector('button[aria-label="Zoom in"]')).toBeNull();
    document.body.innerHTML = "";
    const on = await mount();
    expect(on.root.querySelector('button[aria-label="Zoom in"]')).not.toBeNull();
  });

  it("step back to the whole plan", async () => {
    const t = await mount();
    t.wheel(-1000);
    await frame();
    await t.card.updateComplete;
    expect(t.transform().scale).toBeGreaterThan(1);
    const out = t.root.querySelector<HTMLButtonElement>('button[aria-label="Zoom out"]')!;
    expect(out).not.toBeNull();
    await userEvent.click(out);
    await t.card.updateComplete;
    expect(t.transform()).toEqual({ tx: 0, ty: 0, scale: 1 });
  });
});

describe("the touch claim", () => {
  it("claims the whole gesture in 3D, so one finger can move in x and y", async () => {
    const off = await mount({ navigation3d: undefined });
    expect(getComputedStyle(off.plan()).touchAction).toBe("auto");
    document.body.innerHTML = "";
    const on = await mount();
    // A one-finger drag must move the picture up and down as well as
    // sideways, so the browser cannot keep the vertical part for scrolling.
    expect(getComputedStyle(on.plan()).touchAction).toBe("none");
  });

  it("is not made in the 2D view", async () => {
    const t = await mount({ view: "2d" });
    expect(getComputedStyle(t.plan()).touchAction).toBe("auto");
  });
});

describe("two fingers", () => {
  it("zoom, and the picture stays where the pinch put it", async () => {
    const t = await mount();
    const r = t.plan().getBoundingClientRect();
    const cy = r.top + r.height / 2;
    t.pointer("pointerdown", 1, r.left + 150, cy);
    t.pointer("pointerdown", 2, r.left + 250, cy, { isPrimary: false });
    await frame();
    t.pointer("pointermove", 2, r.left + 350, cy, { isPrimary: false });
    await frame();
    t.pointer("pointerup", 2, r.left + 350, cy, { isPrimary: false });
    t.pointer("pointerup", 1, r.left + 150, cy);
    await t.card.updateComplete;
    await frame();
    expect(t.transform().scale).toBeGreaterThan(1);
  });

  it("do not press a device", async () => {
    const t = await mount();
    const calls: unknown[] = [];
    t.card.hass = {
      ...hass,
      callService: () => {
        calls.push(1);
      },
    } as unknown as FloorplanCard["hass"];
    await t.card.updateComplete;
    const lamp = t.root.querySelector<HTMLElement>(".item")!;
    const lr = lamp.getBoundingClientRect();
    t.pointer("pointerdown", 1, lr.left + 5, lr.top + 5);
    t.pointer("pointerdown", 2, lr.left + 120, lr.top + 40, { isPrimary: false });
    await frame();
    t.pointer("pointermove", 2, lr.left + 200, lr.top + 40, { isPrimary: false });
    await frame();
    t.pointer("pointerup", 2, lr.left + 200, lr.top + 40, { isPrimary: false });
    t.pointer("pointerup", 1, lr.left + 5, lr.top + 5);
    await t.card.updateComplete;
    await new Promise((res) => setTimeout(res, 300)); // past the double-tap window
    expect(calls).toEqual([]);
  });

  it("move a whole plan freely, within the margin", async () => {
    const t = await mount();
    const r = t.plan().getBoundingClientRect();
    const cy = r.top + r.height / 2;
    t.pointer("pointerdown", 1, r.left + 100, cy);
    t.pointer("pointerdown", 2, r.left + 200, cy, { isPrimary: false });
    await frame();
    // Both fingers travel, neither spreads: a move, which the margin allows.
    t.pointer("pointermove", 1, r.left + 160, cy);
    t.pointer("pointermove", 2, r.left + 260, cy, { isPrimary: false });
    await frame();
    t.pointer("pointerup", 2, r.left + 260, cy, { isPrimary: false });
    t.pointer("pointerup", 1, r.left + 160, cy);
    await t.card.updateComplete;
    const v = t.transform();
    expect(v.scale).toBe(1);
    expect(v.tx).toBeGreaterThan(0);
    expect(v.tx).toBeLessThanOrEqual(NAVIGATION_MARGIN_PCT);
  });
});

describe("navigation2d in the flat view", () => {
  const flat = { view: "2d", navigation3d: undefined, navigation2d: true } as Partial<FloorplanCardConfig>;

  it("adds the +/− buttons and the sideways-only touch claim", async () => {
    const t = await mount(flat);
    expect(t.root.querySelector('button[aria-label="Zoom in"]')).not.toBeNull();
    expect(getComputedStyle(t.plan()).touchAction).toBe("pan-y");
  });

  it("zooms with the plain wheel about the cursor", async () => {
    const t = await mount(flat);
    const ev = t.wheel(-100);
    expect(ev.defaultPrevented).toBe(true);
    await frame();
    await t.card.updateComplete;
    expect(t.transform().scale).toBeGreaterThan(1);
  });

  it("pinches with two fingers", async () => {
    const t = await mount(flat);
    const r = t.plan().getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    t.pointer("pointerdown", 1, cx - 50, cy);
    t.pointer("pointerdown", 2, cx + 50, cy, { isPrimary: false });
    await frame();
    t.pointer("pointermove", 1, cx - 100, cy);
    t.pointer("pointermove", 2, cx + 100, cy, { isPrimary: false });
    await frame();
    t.pointer("pointerup", 2, cx + 100, cy, { isPrimary: false });
    t.pointer("pointerup", 1, cx - 100, cy);
    await t.card.updateComplete;
    await frame();
    expect(t.transform().scale).toBeGreaterThan(1.5);
  });

  it("drags with one button at 1x, up to half a card", async () => {
    const t = await mount(flat);
    await t.drag(1000, 1000, 0);
    expect(t.transform()).toEqual({ tx: NAVIGATION_MARGIN_PCT, ty: NAVIGATION_MARGIN_PCT, scale: 1 });
  });

  it("moves with the right button and opens no menu", async () => {
    const t = await mount(flat);
    const menu = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    t.plan().dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    await t.drag(50, 0);
    expect(t.transform().tx).toBeGreaterThan(0);
  });

  it("does nothing in the 3D view, which has navigation3d", async () => {
    const t = await mount({ view: "3d", navigation3d: undefined, navigation2d: true });
    expect(getComputedStyle(t.plan()).touchAction).toBe("auto");
    expect(t.wheel(-100).defaultPrevented).toBe(false);
    expect(t.root.querySelector('button[aria-label="Zoom in"]')).toBeNull();
  });

  it("is not consumed in the 2D view while the option is off", async () => {
    const t = await mount({ view: "2d", navigation3d: undefined, navigation2d: undefined });
    expect(t.wheel(-100).defaultPrevented).toBe(false);
    expect(getComputedStyle(t.plan()).touchAction).toBe("auto");
  });
});
