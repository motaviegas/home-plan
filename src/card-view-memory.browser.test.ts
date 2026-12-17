import { afterEach, describe, expect, it } from "vitest";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { FloorplanCardConfig } from "./types";

let seq = 0;
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function config(): FloorplanCardConfig {
  const n = seq++;
  return {
    type: "custom:home-plan-card",
    width: 400,
    height: 200,
    view: "3d",
    navigation3d: true,
    showViewControls: true,
    floors: [{
      id: `memory-ground-${n}`,
      name: "Ground",
      walls: [],
      openings: [],
      items: [],
      texts: [],
      furniture: [],
      trackers: [],
      areas: [],
    }],
  } as unknown as FloorplanCardConfig;
}

async function mount(c: FloorplanCardConfig) {
  const host = document.createElement("div");
  host.style.width = "800px";
  host.style.height = "400px";
  document.body.append(host);
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.setConfig(c);
  card.hass = { states: {}, entities: {} } as FloorplanCard["hass"];
  host.append(card);
  await card.updateComplete;
  const root = card.shadowRoot!;
  const still = new CSSStyleSheet();
  still.replaceSync(".plan-zoom { transition: none !important; }");
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, still];
  return { card, host, root };
}

function scaleOf(root: ShadowRoot): number {
  const m = root.querySelector<HTMLElement>(".plan-zoom")!.style.transform
    .match(/scale\(([-\d.e]+)\)/);
  return Number(m?.[1] ?? 1);
}

function rotationText(root: ShadowRoot): string {
  return root.querySelector<HTMLOutputElement>("output[aria-label=\"View rotation\"]")!.textContent!.trim();
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("remembered viewer position", () => {
  it("resumes the turn and zoom after the card is rebuilt", async () => {
    const c = config();
    const first = await mount(c);
    const plan = first.root.querySelector<HTMLElement>(".plan")!;
    const r = plan.getBoundingClientRect();
    plan.dispatchEvent(new WheelEvent("wheel", {
      deltaY: -100, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2,
      bubbles: true, composed: true, cancelable: true,
    }));
    await frame();
    await first.card.updateComplete;
    const zoomed = scaleOf(first.root);
    expect(zoomed).toBeGreaterThan(1);

    first.root.querySelector<HTMLButtonElement>('button[aria-label="Rotate right"]')!.click();
    await new Promise((resolve) => setTimeout(resolve, 500));
    await first.card.updateComplete;
    expect(rotationText(first.root)).toBe("90°");

    // Leaving the dashboard and coming back builds a new card element.
    first.host.remove();

    const second = await mount(c);
    expect(scaleOf(second.root)).toBeCloseTo(zoomed, 3);
    expect(rotationText(second.root)).toBe("90°");

    // Reset view clears what was remembered for the next visit.
    second.root.querySelector<HTMLButtonElement>('button[aria-label="Reset view"]')!.click();
    await frame();
    await second.card.updateComplete;
    second.host.remove();
    const third = await mount(c);
    expect(scaleOf(third.root)).toBe(1);
    expect(rotationText(third.root)).toBe("0°");
  });
});
