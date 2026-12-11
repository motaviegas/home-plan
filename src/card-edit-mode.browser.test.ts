import { afterEach, expect, it } from "vitest";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import { DEFAULT_WIDTH, DEFAULT_HEIGHT, type FloorplanCardConfig } from "./types";

/**
 * Bug: in dashboard edit mode Home Assistant draws its pencil over the card,
 * and it ends up "hidden under other elements". Home Assistant reserves room
 * for a card from `getCardSize()` (masonry) and `getGridOptions().rows`
 * (sections). This card reported a constant — 6 units and 8 rows — so a plan
 * taller than the default 5:3 canvas drew past the reserved box and painted
 * over whatever came next, the next card's pencil included.
 *
 * This case fails before the fix: a 1000 × 1480 canvas asks for 8 rows
 * (448px of room) while its drawing is 740px tall, so the card covers the
 * 20px strip below the slot — the strip where the next card's pencil is.
 */
const ROW_PX = 56;

function plan(width: number, height: number): FloorplanCardConfig {
  return {
    type: "custom:home-plan-card",
    width,
    height,
    floors: [
      { id: "ground", name: "Ground", walls: [], openings: [], items: [], texts: [], trackers: [], areas: [], furniture: [] },
    ],
  } as FloorplanCardConfig;
}

async function mount(width: number, height: number) {
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.hass = { states: {}, entities: {} } as unknown as FloorplanCard["hass"];
  card.setConfig(plan(width, height));
  document.body.append(card);
  await card.updateComplete;

  // What Home Assistant reserves for the card, from the card's own report.
  const rows = card.getGridOptions().rows;
  const slot = document.createElement("div");
  slot.style.cssText = `position: relative; width: 500px; height: ${rows * ROW_PX}px;`;
  // The card's slot, as the dashboard lays it out.
  const holder = document.createElement("div");
  holder.style.cssText = "width: 500px;";
  slot.append(holder);
  document.body.append(slot);
  holder.append(card);
  await card.updateComplete;
  return { card, slot, holder };
}

afterEach(() => {
  document.body.innerHTML = "";
});

it("keeps a portrait plan inside the room the dashboard reserves", async () => {
  const { card, slot } = await mount(1000, 1480);
  const slotRect = slot.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  // The strip just below the slot is where the next card's pencil sits.
  const below = document.elementFromPoint(slotRect.left + slotRect.width / 2, slotRect.bottom + 20);
  expect(below?.localName, "the card draws over the card below it").not.toBe("home-plan-card");
  expect(cardRect.height).toBeLessThanOrEqual(slotRect.height + 1);
});

it("keeps the default canvas at the room it always had", async () => {
  const { card, slot } = await mount(DEFAULT_WIDTH, DEFAULT_HEIGHT);
  const slotRect = slot.getBoundingClientRect();
  expect(card.getGridOptions().rows).toBe(8);
  expect(card.getCardSize()).toBe(6);
  expect(card.getBoundingClientRect().height).toBeLessThanOrEqual(slotRect.height + 1);
});
