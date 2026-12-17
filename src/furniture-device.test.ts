import { describe, expect, it } from "vitest";
import { furnitureForm } from "./editor-forms";
import type { Furniture } from "./types";

const base: Furniture = { id: "tv", type: "tv", x: 0, y: 0, w: 90, h: 10 };

describe("furniture device form", () => {
  it("offers device options only when device mode is on", () => {
    const off = furnitureForm(base);
    expect(off.fields.some((f) => f.name === "device")).toBe(true);
    expect(off.fields.some((f) => f.name === "showState")).toBe(false);
    expect(off.data.device).toBe(false);

    const on = furnitureForm({ ...base, device: true, entity: "media_player.tv" });
    expect(on.fields.some((f) => f.name === "showState")).toBe(true);
    expect(on.fields.some((f) => f.name === "iconSize")).toBe(true);
    expect(on.fields.some((f) => f.name === "labelPosition")).toBe(true);
    expect(on.data.device).toBe(true);
  });

  it("keeps device properties readable back into the form", () => {
    const form = furnitureForm({
      ...base,
      entity: "media_player.tv",
      device: true,
      showState: true,
      showName: true,
      name: "Living TV",
      icon: "mdi:television",
      iconSize: 64,
      labelSize: 16,
      labelPosition: "above",
    });
    expect(form.data).toMatchObject({
      device: true,
      showState: true,
      showName: true,
      name: "Living TV",
      icon: "mdi:television",
      iconSize: 64,
      labelSize: 16,
      labelPosition: "above",
    });
  });

  it("drops empty device fields and defaults when saving", () => {
    const form = furnitureForm(base);
    const patch = form.toPatch!({
      ...form.data,
      device: false,
      showState: false,
      showName: false,
      name: "  ",
      icon: "",
      iconSize: 34,
      labelSize: 12,
      labelPosition: "below",
    }) as Record<string, unknown>;
    expect(patch.device).toBeUndefined();
    expect(patch.showState).toBeUndefined();
    expect(patch.showName).toBeUndefined();
    expect(patch.name).toBeUndefined();
    expect(patch.icon).toBeUndefined();
    expect(patch.iconSize).toBeUndefined();
    expect(patch.labelSize).toBeUndefined();
    expect(patch.labelPosition).toBeUndefined();
  });
});
