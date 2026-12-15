# Hero props (WebGL)

Some objects decide whether a plan looks like a plan or like a place: a car in
the garage, a bath with a curved rim, a tree that is not a circle. Those can be
drawn as real geometry, with a camera that matches the 3D view exactly.

This is **P1** of that work: the layer, the camera, one shipped test prop and the
fallback. Light, shadow, the Home Assistant theme and the prepared catalogue come
later.

## Turning it on

```yaml
type: custom:home-plan-card
view: 3d
heroes: true
furniture:
  - id: car
    type: heroCar
    x: 200
    'y': 150
    w: 200
    h: 90
```

- `heroes: true` loads `home-plan-hero.js` (three.js and the layer) **only when
  it is on**, and only in the 3D view. Off is exactly the card as it was.
- A symbol opts in with its own `hero` block; `heroCar` is the shipped example:

```json
"hero": { "model": "hero-test" }
```

- `model3d` stays required. It is what the 3D view draws whenever the layer is
  off, unsupported, still loading, or refused the model — so a piece is never
  missing from the picture.

## What the layer does

- The canvas sits inside `.plan-zoom`, under the badges. Pan, zoom, the room
  framing and the viewer's quarter turns are the card's existing CSS transform,
  so the layer inherits them and moves with the plan.
- The camera is an orthographic camera at the card's own viewing corner. Its
  pixels match `projectPlanPoint` in `src/projection.ts` to 0.000 px; the browser
  test asserts less than half a pixel.
- Nothing animates. A frame is drawn when the view, the floor, the turn, the size
  or a piece changes — an idle dashboard costs no frames.
- **One scale factor per piece.** A hero piece can be resized but never stretched:
  width, height and depth keep the model's proportion, and the tighter of the two
  slot ratios wins. Free width and height belong to the parametric furniture, not
  here.
- No framebuffer at 1× is cropped to make dragging possible: the whole floor stays
  visible inside the card, and the user zooms in to see detail.

## Known limitation in this phase

The SVG keeps drawing the piece while the layer draws its mesh on top: with
`furniture3d: true` you can see the block under the car. That is deliberate for
now — the SVG is the fallback until the chunk has loaded, and switching it off
the moment the mesh appears needs the layer's own report of what it drew, which
comes with the lighting phase (P2). Without `furniture3d` the duplicate is the
flat glyph under the piece and reads as its shadow.

## What it costs

Measured on 2026-12-10, this branch, `npm run build`:

| File | Raw | gzip -9 |
|---|---|---|
| `dist/home-plan-hero.js` | 626 578 B | 156 554 B |
| `dist/models/hero-test.glb` | 9 204 B | — |

The budget is **225 KB gzip** for the chunk, so there is room. The layer is
fetched once and cached by the browser; a dashboard without `heroes: true` never
asks for it.

## Preparing a model

`tools/prepare-hero.mjs` turns a glTF into a prop the layer can draw. It strips
textures, UVs, normals and every material, welds, simplifies, bakes contact
darkening into vertex colours and quantizes positions.

```bash
node tools/prepare-hero.mjs --input car.glb --id my-car --length 450
```

Then copy `public/models/my-car.glb` into `src/hero/models/`, add it to
`HERO_MODELS` in `src/hero/hero-assets.ts`, and name it in the symbol's `hero`
block. The requirements the script enforces, and the layer assumes:

| Rule | Why |
|---|---|
| 1 unit = 1 cm | the card's plan units map straight through |
| Y up, front on **+Z** | the layer turns it upright with one +90° on x |
| origin at the footprint centre, feet at 0 | the piece lands on the floor and turns about its middle |
| ≤ 120 KB, ≤ 10 000 triangles | 12–13 bytes per triangle in the packed file |

## Attribution

three.js is MIT. Its licence notice is kept in the chunk
(`@license` comments survive the build) and the repository's `LICENSE` covers the
rest.
