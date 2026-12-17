import { afterEach, describe, expect, it } from "vitest";
import { userEvent } from "@vitest/browser/context";
import "./floorplan-card";
import type { FloorplanCard } from "./floorplan-card";
import type { FloorplanCardConfig, Furniture } from "./types";

let seq = 0;
const calls: { domain: string; service: string; data: unknown }[] = [];
const moreInfo: string[] = [];

function config(piece: Partial<Furniture>): FloorplanCardConfig {
  const n = seq++;
  return {
    type: "custom:home-plan-card",
    width: 500,
    height: 400,
    view: "2d",
    floors: [{
      id: `device-ground-${n}`,
      name: "Ground",
      walls: [],
      openings: [],
      items: [],
      texts: [],
      trackers: [],
      areas: [],
      furniture: [{ id: "tv", type: "tv", x: 250, y: 200, w: 120, h: 40, ...piece }],
    }],
  } as unknown as FloorplanCardConfig;
}

function makeHass(states: Record<string, { state: string; attributes?: Record<string, unknown> }>) {
  return {
    states: Object.fromEntries(
      Object.entries(states).map(([id, st]) => [
        id,
        { entity_id: id, attributes: st.attributes ?? {}, state: st.state },
      ]),
    ),
    entities: {},
    callService: (domain: string, service: string, data: unknown) => {
      calls.push({ domain, service, data });
    },
    formatEntityState: (_st: { state: string }) => _st.state,
  } as unknown as FloorplanCard["hass"];
}

async function mount(piece: Partial<Furniture>, states: Record<string, { state: string; attributes?: Record<string, unknown> }>) {
  const host = document.createElement("div");
  host.style.width = "800px";
  host.style.height = "500px";
  document.body.append(host);
  const card = document.createElement("home-plan-card") as FloorplanCard;
  card.setConfig(config(piece));
  card.hass = makeHass(states);
  host.append(card);
  await card.updateComplete;
  card.addEventListener("hass-more-info", (ev) =>
    moreInfo.push((ev as CustomEvent<{ entityId: string }>).detail.entityId));
  return { card, root: card.shadowRoot! };
}

afterEach(() => {
  document.body.innerHTML = "";
  calls.length = 0;
  moreInfo.length = 0;
});

describe("furniture as a device", () => {
  it("shows the entity's state icon, state label and configured size", async () => {
    const { root } = await mount(
      {
        entity: "media_player.tv",
        device: true,
        showState: true,
        showName: true,
        iconSize: 64,
        activeColor: "#fdd835",
      },
      {
        "media_player.tv": {
          state: "playing",
          attributes: { friendly_name: "Living TV", icon: "mdi:television-play" },
        },
      },
    );
    const device = root.querySelector<HTMLElement>(".fp-furniture-device")!;
    expect(device).not.toBeNull();
    const link = device.querySelector<HTMLElement>(".fp-furniture-link")!;
    expect(link).not.toBeNull();
    expect(link.classList.contains("badge")).toBe(true);
    expect(link.querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:television-play");
    expect(link.style.width).toBe("64px");
    expect(link.style.height).toBe("64px");
    expect(device.querySelector(".label")?.textContent).toBe("Living TV · playing");
    expect(device.classList.contains("on")).toBe(true);
  });

  it("follows the entity state and taps more-info for a media player by default", async () => {
    const { card, root } = await mount(
      { entity: "media_player.tv", device: true, showState: true },
      {
        "media_player.tv": {
          state: "off",
          attributes: { friendly_name: "Living TV" },
        },
      },
    );
    const device = root.querySelector<HTMLElement>(".fp-furniture-device")!;
    expect(device.querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:television-off");
    expect(device.querySelector(".label")?.textContent).toBe("off");
    expect(device.classList.contains("on")).toBe(false);

    await userEvent.click(device.querySelector<HTMLElement>(".fp-furniture-link")!);
    expect(moreInfo).toEqual(["media_player.tv"]);

    card.hass = makeHass({
      "media_player.tv": {
        state: "playing",
        attributes: { friendly_name: "Living TV" },
      },
    });
    await card.updateComplete;
    const updated = card.shadowRoot!.querySelector<HTMLElement>(".fp-furniture-device")!;
    expect(updated.querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:television-play");
    expect(updated.classList.contains("on")).toBe(true);
  });

  it("toggles a switch-like entity on tap by default", async () => {
    const { root } = await mount(
      { entity: "light.tv", device: true, showState: false },
      { "light.tv": { state: "off", attributes: { friendly_name: "TV light" } } },
    );
    const link = root.querySelector<HTMLElement>(".fp-furniture-device .fp-furniture-link")!;
    await userEvent.click(link);
    expect(calls).toEqual([
      { domain: "homeassistant", service: "toggle", data: { entity_id: "light.tv" } },
    ]);
  });

  it("lets the drawing take the tap when the control icon is hidden, keeping the label", async () => {
    const { root } = await mount(
      { entity: "light.tv", device: true, showState: true, showIcon: false },
      { "light.tv": { state: "off", attributes: { friendly_name: "TV light" } } },
    );
    const device = root.querySelector<HTMLElement>(".fp-furniture-device")!;
    expect(device.querySelector(".fp-furniture-link")).toBeNull();
    expect(device.querySelector(".label")?.textContent).toBe("off");
    const hit = root.querySelector(".fp-furniture-hit");
    expect(hit?.getAttribute("role")).toBe("button");
    hit?.dispatchEvent(new CustomEvent("action", { detail: { action: "tap" } }));
    expect(calls).toEqual([
      { domain: "homeassistant", service: "toggle", data: { entity_id: "light.tv" } },
    ]);
  });
});
