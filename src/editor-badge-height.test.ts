import { describe, expect, it } from "vitest";
import { itemBadgeForm } from "./editor-forms";
import type { FloorItem } from "./types";

/**
 * Bug: "Height above floor" on a device's badge. The control belongs to the
 * Badge group and writes the badge's mounting height into the config, and the
 * write used to replace the whole `elevation` object — so anything else kept
 * there (a hand-written `to`, as furniture has) was dropped on the way out.
 * The group also never named the field, so the control appeared only in the
 * quick Properties strip.
 *
 * The `to` case fails before the fix: `toPatch` wrote `{ from: 250 }`.
 */
const lamp: FloorItem = { id: "lamp", entity: "light.lamp", kind: "light", x: 20, y: 30 };

describe("the badge's mounting height", () => {
  it("writes the height into the badge's own elevation, not a flat key", () => {
    const form = itemBadgeForm(lamp);
    expect(form.toPatch({ elevationFrom: 250 })).toEqual({ elevation: { from: 250 } });
    expect("elevationFrom" in form.toPatch({ elevationFrom: 250 })).toBe(false);
  });

  it("reads a stored height back into the field", () => {
    expect(itemBadgeForm({ ...lamp, elevation: { from: 250 } }).data.elevationFrom).toBe(250);
    expect(itemBadgeForm(lamp).data.elevationFrom).toBeUndefined();
  });

  it("keeps the rest of the elevation it writes over", () => {
    const raised = { ...lamp, elevation: { from: 100, to: 0.8 } } as FloorItem;
    expect(itemBadgeForm(raised).toPatch({ elevationFrom: 250 })).toEqual({
      elevation: { from: 250, to: 0.8 },
    });
    expect(itemBadgeForm(raised).toPatch({ elevationFrom: "" })).toEqual({
      elevation: { from: undefined, to: 0.8 },
    });
  });

  it("clears the height when the field is emptied", () => {
    const form = itemBadgeForm({ ...lamp, elevation: { from: 80 } });
    expect(form.toPatch({ elevationFrom: "" })).toEqual({ elevation: { from: undefined } });
    // Junk is no height either, so it is not a number the card has to clamp.
    for (const junk of ["", -1, Infinity, NaN, 10001]) {
      expect(form.toPatch({ elevationFrom: junk })).toEqual({ elevation: { from: undefined } });
    }
  });

  it("leaves the height alone when another badge field is edited", () => {
    const raised = { ...lamp, elevation: { from: 250 } } as FloorItem;
    expect(itemBadgeForm(raised).toPatch({ size: 40 })).toEqual({ size: 40 });
    expect(itemBadgeForm(raised).toPatch({ angle: 90 })).toEqual({ angle: 90 });
    expect(itemBadgeForm(raised).toPatch({ badgeMode: "value" })).not.toHaveProperty("elevation");
  });
});
