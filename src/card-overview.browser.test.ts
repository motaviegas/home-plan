import { afterEach, describe, expect, it } from "vitest";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { Floor, FloorplanCardConfig } from "./types";

/**
 * The floors overview (`overview`): every indoor storey stacked in one 3D
 * view, roof included, with a roof-anchored sensor panel showing on its roof.
 *
 * The behaviour these tests pin down is what the option buys and what the
 * default must not change: an indoor floor in 3D draws no roof at all until
 * the option is on, and then the whole building — every floor's walls up
 * through the roof — is in one picture.
 */

const walls = [
  { id: "n", x1: 20, y1: 20, x2: 380, y2: 20 },
  { id: "e", x1: 380, y1: 20, x2: 380, y2: 280 },
  { id: "s", x1: 380, y1: 280, x2: 20, y2: 280 },
  { id: "w", x1: 20, y1: 280, x2: 20, y2: 20 },
];

const room = { id: "living", name: "Living", points: [
  { x: 20, y: 20 }, { x: 380, y: 20 }, { x: 380, y: 280 }, { x: 20, y: 280 },
] };

const roofPoints = [
  { x: 20, y: 20 }, { x: 380, y: 20 }, { x: 380, y: 280 }, { x: 20, y: 280 },
];

/** Ground floor and first floor, each with its own roof. */
function floors(): Floor[] {
  return [
    {
      id: "ground", name: "Ground", level: 0, walls, openings: [], items: [], texts: [],
      furniture: [], trackers: [], areas: [room],
      roofs: [{ id: "ground_roof", type: "gable", points: roofPoints, height: 30 }],
      panels: [],
    },
    {
      id: "first", name: "First", level: 1, walls, openings: [],
      // The rooftop equipment's sensor, bound to the roof it sits on.
      items: [{ id: "tank", kind: "sensor", entity: "sensor.tank_level", x: 200, y: 150, showState: true }],
      texts: [], furniture: [], trackers: [], areas: [room],
      roofs: [{ id: "house_roof", type: "hip", points: roofPoints, height: 40 }],
      panels: [{
        id: "solar", x: 120, y: 90, title: "Solar", targetType: "roof", targetId: "house_roof",
        metrics: [{ entity: "sensor.solar_power", label: "Power" }],
      }],
    },
  ];
}

function config(extra: Partial<FloorplanCardConfig> = {}): FloorplanCardConfig {
  return {
    type: "custom:home-plan-card", width: 400, height: 300, view: "3d", wallHeight: 60,
    defaultFloor: "first", floors: floors(), ...extra,
  } as FloorplanCardConfig;
}

async function mount(extra: Partial<FloorplanCardConfig> = {}) {
  const host = document.createElement("div");
  host.style.width = "700px";
  document.body.append(host);
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.setConfig(config(extra));
  card.hass = {
    states: {
      "sensor.solar_power": { entity_id: "sensor.solar_power", state: "2480", attributes: { unit_of_measurement: "W" } },
      "sensor.tank_level": { entity_id: "sensor.tank_level", state: "64", attributes: { unit_of_measurement: "%" } },
    },
    entities: {},
    formatEntityState: (s: { state: string; attributes?: Record<string, unknown> }) =>
      `${s.state}${s.attributes?.unit_of_measurement ? ` ${s.attributes.unit_of_measurement}` : ""}`,
  } as unknown as FloorplanCard["hass"];
  host.append(card);
  await card.updateComplete;
  return { card, root: card.shadowRoot! };
}

afterEach(() => { document.body.innerHTML = ""; });

describe("floors overview", () => {
  it("draws no roof on an indoor floor in 3D until the option is on", async () => {
    const { root } = await mount();
    expect(root.querySelectorAll(".fp-iso-roof-button")).toHaveLength(0);
  });

  it("stands every floor and its roof in one view", async () => {
    const plain = await mount();
    const wallsPlain = plain.root.querySelectorAll(".fp-iso-wall").length;
    const overview = await mount({ overview: true });
    // Two identical storeys: twice the standing walls of the single-floor 3D
    // view, and the roofs that only the overview draws.
    expect(overview.root.querySelectorAll(".fp-iso-wall").length).toBe(wallsPlain * 2);
    expect(overview.root.querySelectorAll(".fp-iso-roof-button").length).toBeGreaterThan(0);
  });

  it("shows a roof-anchored sensor panel on the roof, with its leader line", async () => {
    const plain = await mount();
    expect(plain.root.querySelector(".fp-info-panel")).toBeNull();

    const { root } = await mount({ overview: true });
    const panel = root.querySelector<HTMLElement>('.fp-info-panel[data-panel-id="solar"]');
    expect(panel).not.toBeNull();
    expect(panel!.textContent).toContain("Solar");
    expect(panel!.textContent).toContain("2480");
    // The reading belongs to the roof, so the panel is tied to it by a line.
    expect(root.querySelector('.fp-iso-leader-lines .fp-panel-leader[data-panel-id="solar"]')).not.toBeNull();
  });

  it("does nothing in the flat plan, where there is no height to stack", async () => {
    const { root } = await mount({ overview: true, view: "2d" });
    expect(root.querySelectorAll(".fp-iso-wall")).toHaveLength(0);
    expect(root.querySelector(".fp-info-panel")).toBeNull();
  });

  it("keeps an outdoor floor's own stack as it was", async () => {
    // A courtyard already stacks the building; the option must not draw it a
    // second time on top.
    const yard: Floor = {
      id: "yard", name: "Yard", isOutdoor: true, level: 0, walls: [], openings: [], items: [],
      texts: [], furniture: [], trackers: [], areas: [room], roofs: [], panels: [],
    };
    const plain = await mount({ floors: [...floors(), yard], defaultFloor: "yard" });
    const on = await mount({ floors: [...floors(), yard], defaultFloor: "yard", overview: true });
    expect(on.root.querySelectorAll(".fp-iso-wall").length).toBe(
      plain.root.querySelectorAll(".fp-iso-wall").length
    );
  });
});
