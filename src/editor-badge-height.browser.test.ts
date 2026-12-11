import { afterEach, describe, expect, it } from "vitest";
import { LitElement, html } from "lit";
import "./editor";
import type { FloorplanCardEditor } from "./editor";
import type { FormField } from "./editor-forms";
import type { FloorplanCardConfig } from "./types";

/**
 * Bug: "Height above floor" on a device's badge. The owner reports it in the
 * device's **Style → Badge** group, where the plan is isometric: setting 250
 * never reached the saved configuration.
 *
 * The Badge group's field list did not name `elevationFrom`, so the control
 * rendered only in the quick Properties strip and the group the owner works in
 * offered no such field at all — this case fails before the fix, on the missing
 * field. The second case proves the same control writes and reads the height.
 */
class NumberForm extends LitElement {
  static properties = { data: {}, schema: {} };
  data: Record<string, unknown> = {};
  schema: FormField[] = [];
  render() {
    return html`${this.schema
      .filter((field) => "number" in field.selector)
      .map(
        (field) => html`<input
          aria-label=${field.name}
          type="number"
          .value=${String(this.data[field.name] ?? "")}
          @input=${(event: Event) => {
            const input = event.target as HTMLInputElement;
            this.dispatchEvent(
              new CustomEvent("value-changed", {
                detail: {
                  value: {
                    ...this.data,
                    [field.name]: input.value === "" ? undefined : input.valueAsNumber,
                  },
                },
                bubbles: true,
                composed: true,
              })
            );
          }}
        />`
      )}`;
  }
}
if (!customElements.get("ha-form")) customElements.define("ha-form", NumberForm);

const ownerItem = {
  id: "hall_power",
  entity: "sensor.1_pm_luz_hall_entrada_power",
  kind: "sensor",
  x: 120,
  y: 140,
  labelSize: 8,
  glow: true,
  stripLength: 400,
  glowWidth: 36,
  glowRadius: 20,
  hold_action: { action: "url", url_path: "" },
  enableHideByEntity: false,
};

function config(item: Record<string, unknown>): FloorplanCardConfig {
  return {
    type: "custom:home-plan-card",
    width: 1000,
    height: 720,
    view: "3d",
    floors: [
      {
        id: "ground",
        name: "Ground",
        walls: [],
        openings: [],
        items: [item as never],
        texts: [],
        trackers: [],
        areas: [],
        furniture: [],
      },
    ],
  };
}

async function settle(editor: FloorplanCardEditor) {
  await editor.updateComplete;
  for (const form of editor.shadowRoot!.querySelectorAll<NumberForm>("ha-form")) {
    await form.updateComplete;
  }
}

async function mount(cfg: FloorplanCardConfig, page: string) {
  const editor = document.createElement("home-plan-card-editor") as FloorplanCardEditor;
  editor.style.width = "1300px";
  editor.setConfig(cfg);
  document.body.append(editor);
  (editor as unknown as { _selection: unknown[] })._selection = [
    { kind: "item", id: "hall_power" },
  ];
  // Selecting resets the inspector to Properties, so the page is chosen after
  // that render, exactly as a click on the tab would.
  await settle(editor);
  (editor as unknown as { _selectionPage: string })._selectionPage = page;
  editor.requestUpdate();
  await settle(editor);
  return editor;
}

function heightForm(editor: FloorplanCardEditor): NumberForm | undefined {
  return [...editor.shadowRoot!.querySelectorAll<NumberForm>("ha-form")].find((form) =>
    form.schema.some((field) => field.name === "elevationFrom")
  );
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the badge's mounting height reaches the saved config", () => {
  it("is offered in the device's Badge group", async () => {
    const editor = await mount(config(ownerItem), "appearance");
    const badgeGroup = editor.shadowRoot!.querySelector('[data-group="Badge"]')!;
    const form = heightForm(editor);
    expect(form, "the Badge group offers no height field").toBeTruthy();
    // The control is the badge's mounting height, and it lives in the group.
    expect(form!.schema.find((field) => field.name === "elevationFrom")!.label).toBe(
      "Height above floor"
    );
    expect(badgeGroup.contains(form!)).toBe(true);
  });

  it("saves 250 typed into the Badge group, and reads it back", async () => {
    const editor = await mount(config(ownerItem), "appearance");
    const saved: FloorplanCardConfig[] = [];
    editor.addEventListener("config-changed", (event) =>
      saved.push((event as CustomEvent).detail.config)
    );
    const input = heightForm(editor)!.shadowRoot!.querySelector("input")!;
    input.focus();
    input.value = "250";
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    await settle(editor);

    const item = saved[saved.length - 1]!.floors![0].items[0];
    expect(item.elevation).toEqual({ from: 250 });
    // The height is the badge's own key, not a stray top-level one.
    expect("elevationFrom" in item).toBe(false);
    // Everything else the owner had stays as it was.
    expect(item).toMatchObject({ labelSize: 8, glow: true, stripLength: 400, glowWidth: 36 });

    // Opening the saved configuration shows the value it stored.
    document.body.innerHTML = "";
    const reopened = await mount(saved[saved.length - 1]!, "appearance");
    const reopenedInput = heightForm(reopened)!.shadowRoot!.querySelector("input")!;
    expect(reopenedInput.value).toBe("250");
  });
});
