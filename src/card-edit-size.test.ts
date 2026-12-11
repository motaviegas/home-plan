// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import "./floorplan-card";
import { cardSizeFor, gridRowsFor, FloorplanCard } from "./floorplan-card";
import { DEFAULT_WIDTH, DEFAULT_HEIGHT, type FloorplanCardConfig } from "./types";

/**
 * Bug: the card reported a constant size (`getCardSize() === 6`,
 * `getGridOptions().rows === 8`) whatever canvas the plan draws. A dashboard
 * reserved that much room, a portrait plan drew past it, and the drawing then
 * covered what sat below — in edit mode, the next card's edit button, which
 * is what the report called "hidden under other elements".
 *
 * These cases fail before the fix: both calls ignored `width`/`height` and
 * answered 6 and 8 for a 1000 × 1480 canvas.
 */
function config(width: unknown, height: unknown): FloorplanCardConfig {
  return { type: "custom:home-plan-card", width, height } as FloorplanCardConfig;
}

function card(width: unknown, height: unknown): FloorplanCard {
  // Detached on purpose: the size report is a property of the config, and a
  // connected card would need layout, `hass` and a ResizeObserver.
  const el = document.createElement("home-plan-card") as FloorplanCard;
  el.setConfig(config(width, height));
  return el;
}

describe("the card reserves the room its plan draws", () => {
  it("keeps the default canvas at the size it always had", () => {
    expect(card(DEFAULT_WIDTH, DEFAULT_HEIGHT).getCardSize()).toBe(6);
    expect(card(DEFAULT_WIDTH, DEFAULT_HEIGHT).getGridOptions()).toEqual({
      columns: 12,
      rows: 8,
      min_columns: 6,
      min_rows: 4,
    });
    // An unset canvas is the default canvas.
    const fallback = document.createElement("home-plan-card") as FloorplanCard;
    fallback.setConfig({ type: "custom:home-plan-card" } as FloorplanCardConfig);
    expect(gridRowsFor(DEFAULT_WIDTH, DEFAULT_HEIGHT)).toBe(8);
  });

  it("reserves a taller slot for a portrait plan", () => {
    const tall = card(1000, 1480);
    const normal = card(DEFAULT_WIDTH, DEFAULT_HEIGHT);
    expect(tall.getCardSize()).toBeGreaterThan(normal.getCardSize());
    expect(tall.getGridOptions().rows).toBeGreaterThan(normal.getGridOptions().rows);
    // Worth several cards' worth of rows: 1480 is about 2.5 default canvases.
    expect(tall.getGridOptions().rows).toBeGreaterThanOrEqual(16);
  });

  it("reserves a shorter slot for a wide plan", () => {
    const wide = card(1440, 600);
    expect(wide.getCardSize()).toBeLessThan(6);
    expect(wide.getGridOptions().rows).toBeLessThan(8);
    // Never below what a row of buttons needs.
    expect(wide.getGridOptions().rows).toBeGreaterThanOrEqual(4);
    expect(wide.getCardSize()).toBeGreaterThanOrEqual(2);
  });

  it("follows a card whose canvas changes under it", () => {
    const el = card(DEFAULT_WIDTH, DEFAULT_HEIGHT);
    expect(el.getGridOptions().rows).toBe(8);
    el.setConfig(config(1000, 1480));
    expect(el.getGridOptions().rows).toBeGreaterThan(8);
    el.setConfig(config(DEFAULT_WIDTH, DEFAULT_HEIGHT));
    expect(el.getGridOptions().rows).toBe(8);
  });

  it("reads a junk canvas as the default one", () => {
    expect(cardSizeFor("wide", DEFAULT_HEIGHT)).toBe(6);
    expect(gridRowsFor(0, DEFAULT_HEIGHT)).toBe(8);
    expect(gridRowsFor(DEFAULT_WIDTH, -5)).toBe(8);
  });
});
