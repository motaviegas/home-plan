import { describe, expect, it } from "vitest";
import {
  canvasFormPatch,
  displayFormSpec,
  projectForm,
  textForm,
  trackerForm,
  wallForm,
} from "./editor-forms";
import { DEFAULT_LENGTH_UNIT, lengthUnitOf, normalizeLengthUnit, type FloorplanCardConfig } from "./types";

const config = (units?: string): FloorplanCardConfig =>
  ({ type: "custom:home-plan-card", width: 1000, height: 600, units }) as FloorplanCardConfig;

describe("units setting", () => {
  it("reads centimetres unless the plan says otherwise", () => {
    expect(normalizeLengthUnit(undefined)).toBe(DEFAULT_LENGTH_UNIT);
    expect(normalizeLengthUnit("")).toBe("cm");
    expect(normalizeLengthUnit("pixels")).toBe("cm");
    expect(lengthUnitOf({})).toBe("cm");
    expect(lengthUnitOf({ units: "ft" })).toBe("ft");
  });

  it("offers the unit once, in the project form, and keeps the default out of the YAML", () => {
    const spec = projectForm(config());
    expect(spec.fields.filter((field) => field.name === "units")).toHaveLength(1);
    const units = spec.fields.find((field) => field.name === "units")!;
    expect((units.selector.select as { options: { value: string }[] }).options.map((o) => o.value))
      .toEqual(["mm", "cm", "m", "in", "ft"]);
    expect(spec.data.units).toBe("cm");
    expect(projectForm(config()).toPatch({ units: "cm" }).units).toBeUndefined();
    expect(projectForm(config()).toPatch({ units: "ft" }).units).toBe("ft");
    // A plan already in metres opens on metres.
    expect(projectForm(config("m")).data.units).toBe("m");
  });

  it("shows a wall in metres and writes it back in centimetres", () => {
    const wall = { id: "w", x1: 100, y1: 200, x2: 400, y2: 200, thickness: 10 };
    const spec = wallForm(wall);
    const shown = displayFormSpec(spec, "m");
    expect(shown.data.x2).toBe(4);
    expect(shown.data.thickness).toBe(0.1);
    // The slider's own range travels with it: 2–40 canvas units reads 0.02–0.4 m.
    const thickness = shown.fields.find((field) => field.name === "thickness")!;
    const range = thickness.selector.number as { min: number; unit_of_measurement: string };
    expect(range.min).toBeCloseTo(0.02, 6);
    expect(range.unit_of_measurement).toBe("m");

    // A number typed in metres becomes the centimetres the config stores.
    expect(canvasFormPatch({ x2: 4.5 }, shown.fields, "m").x2).toBe(450);
    // Only the key the form reported moves; the other lengths are untouched.
    expect(canvasFormPatch({ y2: 2 }, shown.fields, "m")).toEqual({ y2: 200 });
    // Centimetres are the identity, so an untouched plan never changes.
    expect(canvasFormPatch({ x2: 400 }, spec.fields, "cm").x2).toBe(400);
    // Centimetres still name themselves on the field, and keep their numbers.
    const inCm = displayFormSpec(spec, "cm");
    expect(inCm.data.x2).toBe(400);
    expect((inCm.fields.find((field) => field.name === "x2")!.selector.number as {
      unit_of_measurement: string;
    }).unit_of_measurement).toBe("cm");
  });

  it("converts a tracker's box and leaves its marker size alone", () => {
    const spec = trackerForm({ id: "t", x: 200, y: 100, w: 100, h: 50 });
    const shown = displayFormSpec(spec, "m");
    expect(shown.data.w).toBe(1);
    expect(shown.data.y).toBe(1);
    expect(shown.data.dotSize).toBe(spec.data.dotSize);
    expect(canvasFormPatch({ w: 1.2 }, shown.fields, "m")).toEqual({ w: 120 });
  });

  it("leaves a form with no length fields exactly as it was", () => {
    const spec = textForm({ id: "t", text: "Hall", x: 100, y: 100 });
    expect(displayFormSpec(spec, "m")).toBe(spec);
    const angle = { name: "angle", label: "Angle", selector: { number: { min: 0, max: 360 } } };
    expect(canvasFormPatch({ angle: 90 }, [angle], "m")).toEqual({ angle: 90 });
  });
});
