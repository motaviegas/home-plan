# Agent guide

Guidance for AI agents working in this repository. People read
[Contributing](CONTRIBUTING.md) instead: it explains the two TypeScript
projects, the two test suites and the commit style.

## The six places a configuration lives

Every setting of the card — card-level, per floor, per element — has to stay
coherent in six places. A setting that exists in one place and not in another
looks finished and is not.

| # | Place | Where |
| --- | --- | --- |
| 1 | Schema / types | `src/types.ts`: the interface field, its doc comment and, where one exists, the default constant beside it. |
| 2 | Editor form | The builder in `src/editor-forms.ts` (`*Form` functions) **and** the group table that places its fields in `src/editor.ts`: `PROJECT_PAGES`, `SELECTION_PAGES`, `DISPLAY_GROUPS` or the element's own `*_GROUPS` list. |
| 3 | YAML write and read | The same builder's `data` (read) and `toPatch` (write), plus whatever normalizes the key where the card consumes it (`setConfig`, the `normalize*` helpers in `src/render.ts` and friends). |
| 4 | Default value | One constant or normalizer, applied where the value is read. A value equal to the default stays out of the YAML so untouched plans stay terse. |
| 5 | Documentation | The guide the option belongs to under `docs/`, and the tables in `docs/configuration.md`. The README Features list stays at a few grouped lines. |
| 6 | Tests | A node test for the form's `data` and `toPatch`, and a browser test that mounts the element so the field is reachable. |

Two rules apply on top of that:

- **One home in the editor.** Each field appears in exactly one place: one tab
  page, one group inside it. A field reachable twice, or from no page at all,
  is a bug. `expectEveryFieldOnce` in
  `src/editor-navigation.browser.test.ts` enforces this for every tab page: no
  `field-*` id and no `.cfg-group` may repeat, and the rendered fields must
  equal the fields the specs produce. A field added to a spec and named in no
  group fails the test, and so does a destination typo in the group table.
- **Merge, never rebuild.** A patch is merged into the config top level by
  `_patchConfig` (`{ ...config, ...partial }`), so returning a fresh object for
  a nested key deletes every key of that object the form does not show. Build
  nested patches from the current value — `{ ...c.historyReplay, ...changes }` —
  or leave the object alone. This is how a saved config lost settings before.

The test covers fields that come from a `FormSpec` only. Hand-rolled controls
(the sun colours under Project → Sun, the palette editor, the floor summary
rows, the info-panel inspector) are outside it: check those by hand against
the six places.

## Before you close a change

Run all four, from the repository root:

```bash
npm run typecheck     # both TypeScript projects
npm test              # node suite
npm run test:browser  # editor and gesture tests in headless Chromium
npm run build         # the bundle must still build
```

Then review every configuration you touched against the six places above: in
the types, in one editor group, written and read back, defaulted once,
documented, tested. A change that adds a configuration without a group, a
`toPatch` branch or a doc line is not finished.

## Known debt

Current settings that break the rule. They are recorded here, not fixed.
Sites are numbered as in the table above.

The ten settings recorded here for 0.0.3 were reviewed for 0.0.4. Eight are
fixed, each with a control in one place, a `toPatch` that merges, a doc line
and a test:

| Setting | Where the control is |
| --- | --- |
| `historyReplay.lookbackSeconds` | Project → Devices → **Replay window** |
| `historyReplay.defaultSpeed` | Project → Devices → **Playback speed** |
| `floorSummary.metrics` | Project → Plan → **Floor summaries**: one switch per metric |
| `floorSummary.decimals` | Project → Plan → **Floor summaries** → **Temperature decimals** |
| `summary.excludeEntities` | Floor menu (cog beside the floor name) → **Exclude entities** |
| `summary.customText` | Floor menu (cog beside the floor name) → **Custom text** |
| `roomFocus.rooms` | Project → View → Rooms → **Room order** |
| `skylightDrop` | Project → Lighting → Sunlight → **Skylight drop** |

What is left:

| Setting | Missing site | Detail |
| --- | --- | --- |
| `historyReplay.numericSteps` | 2 editor form | No control. `projectReplayForm` (`src/editor-forms.ts`) now merges into the stored object instead of rebuilding it, so the value survives every edit, and `src/editor-forms.test.ts` covers it. Only the editor field is absent. |
| `historyReplay.debug` | 2 editor form | Same: no control, but kept by the merge and covered by the same test. |
