# WebGL 3D (`renderer: "webgl"`)

The card's 3D view has always been an isometric SVG drawing: crisp, cheap, and
fixed at one elevation. `renderer: "webgl"` draws the same floor with three.js
and a real orbit camera, so the house can be moved across the screen and
zoomed like a 3D viewer.

```yaml
view: 3d
renderer: webgl
```

The SVG view stays the default, and stays the editor's drawing surface. If
WebGL2 is missing, or the extra file cannot load, the card falls back to the SVG
view by itself.

## Gestures

The hand follows three.js **OrbitControls** (the control used by
[HomeSmartMesh/web_three_interface](https://github.com/HomeSmartMesh/web_three_interface)):
one finger or the left button orbits, two fingers move and zoom.

| Gesture | Result |
| --- | --- |
| Drag (left button, or one finger) | Orbits the house around the view: across turns it, down tilts it towards the floor (more from above), up flattens it |
| Right-drag, Shift/Ctrl/Meta + left-drag, or two fingers moving together | Moves the picture in x and y with the pointer |
| Wheel, two-finger scroll without pressing, or two fingers spreading/closing | Zooms in and out about the view |
| `+` / `−` | Zoom in steps (in the view controls row when shown, otherwise on the plan) |
| `Escape` | Back to the fitted view |
| Tap | A device toggles. A room does not open: the SVG that carries the room hit targets is not drawn in this view |

The turn and tilt use OrbitControls' height-based speed (`2π × 0.7 × drag ÷ box`
height), so the same gesture feels the same on a phone and on a desktop. A fast
drag is released with a short glide that eases out (damping); it only runs while
the camera is moving, so an idle dashboard still draws no frames. The elevation
stays between 0.15 and 1.45 rad unless the view is reset.

The whole gesture belongs to the card here (`touch-action: none`), because a
one-finger drag has to orbit in both axes instead of scrolling the page. That is
the one place this view differs from `navigation3d` (SVG), which keeps the
page's vertical scroll.

## What it draws

- Room slabs, in their own colours, with each room's fill opacity.
- Walls, with their thickness and height (railings included), cut at their
  doors and windows. Windows are lowered to their sill with a glass pane, and
  door and window panels follow their open state. `wallOpacity` fades walls,
  railings, sills and opaque door/window panels together, while glazed panes
  keep their own 0.35 alpha, as in the SVG view.
- Furniture, from each symbol's `model3d` parts, in its own colour, with glass
  parts drawn translucent.
- The floor background image, with its fit (`stretch`, `contain`, `cover`),
  `imageOpacity`, dark-mode image and inversion.
- `sunDimming`: the sun elevation scales the scene's lights so the plan dims at
  night, as the SVG view dims.

Colours are resolved from the live CSS (theme, skin and palette variables)
before they reach three.js, so the WebGL view matches the SVG colours instead
of inheriting the last room's tone.

## Loading

On first paint the plan and its device badges stay hidden behind a centred
loading bar until the drawing is ready. The WebGL view waits for its extra
chunk and first frame; the SVG view waits for the browser to paint the first
update.

In WebGL the canvas itself is never hidden with `opacity: 0`: only its HTML
overlay is held back, and the card draws a fresh frame as soon as the plan is
revealed and again whenever the screen or app comes back to the foreground.
Hidden canvases lose their frame on some mobile browsers until the next touch.

## Remembered view

Each plan remembers its last viewer position in local storage: the WebGL
turn, tilt, zoom and target, the SVG view's turn, and the free zoom. Leaving
the dashboard or closing the app and coming back resumes that view instead of
resetting to the fitted camera. **Reset view** (or `Escape` in the WebGL view)
clears the remembered camera for the plan.

## What it does not draw yet

- Skylights and roof windows.
- Roofs.
- Sunbeams, ambient daylight, light pools and moonlight (sun dimming only
  scales the scene lights). `line-art` always uses the SVG view.
- Room zoom: the camera owns the view, so tapping a room opens its panel but
  does not reframe it.

## Size

The 3D view fills the box the card gives it instead of keeping the canvas ratio.
On a phone held upright the stage is tall, not a 16:9 strip: the WebGL camera
steps back to fit the plan across the narrow box, and steps back in when the box
is wide. The SVG isometric view gets the same tall stage and centres its drawing
in it, so the 3D view looks right on a phone held upright too. The flat 2D view
keeps the plan's own ratio. The card never grows taller than the screen
(`100dvh - 112px` by default; override it with the `--fp-card-max-height` CSS
variable), so the title row, the view controls and the drawing fit on screen.

## Why it is fast

An orbit frame moves the camera and nothing else. The card does not rebuild the
scene, does not resize the framebuffer, and does not build the SVG plan (which
is why a room cannot be tapped here). Only the camera and the HTML overlay
move.

## Cost

The renderer is a separate file, `dist/home-plan-webgl.js`, fetched only while
`renderer: "webgl"` is on and the 3D view is showing. It bundles three.js, so it
is about the size of the hero chunk (roughly 600 KB raw, 150 KB gzip). A
dashboard that does not ask for it never downloads it.

## Why a second renderer

The SVG projection is affine and fixed at 30°: turning the house is a rotation
of the plan, but tilting it would mean rewriting the projection, the shading,
the visible-face tests and the painter order. A perspective camera gives the
tilt for free, and the card's HTML overlay (badges, labels, text, panels) is
placed by the same projection the camera uses, so it follows the house.
