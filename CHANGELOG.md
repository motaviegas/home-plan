# Changelog

All notable changes to Home Plan. This is a user-facing summary; the full diff
is in the commit history.

## 0.0.25

### Upstream features: light layers, RoomPlan import, pinch, follow

- Rendered light layers and overlays for plans rendered from a 3D model
  (`floor.lightLayers`, `floor.overlays`): light-only pictures are added over
  the floor image with `plus-lighter`, driven by an entity (brightness and
  colour), a sun bearing, sky, moon, a state or a numeric range. Overlays show
  a cut-out (a car, an open door) while an entity is in a state and carry their
  own light layers. `flicker` pulses a layer gently and `pulse` makes it breathe
  for an alert.
- Editor: Project → Plan → Import scan loads an Apple RoomPlan JSON file
  (`CapturedRoom` or `CapturedStructure`) and turns its walls, doors, windows
  and passages into editable elements on the active floor, with a story
  selector for multi-storey scans, **Replace walls** and one-step Undo.
- Two-finger pinch zoom and pan on touch screens under `zoomControls`, and a
  room can zoom on double-tap or hold (`zoomGesture`) without losing device
  taps.
- A person or device can follow the room a presence sensor names (`follow`,
  `follow.at`, `follow.spacing`), gliding between rooms.
- Brought in from `irori-org/easy-floorplan` (commits of 17–22 December); the
  card element, docs and tests keep the Home Plan names.

## 0.0.24

### WebGL transparency and floor image

- The WebGL 3D view now honours wall and room opacity: `wallOpacity` fades
  walls, railings, sills and opaque door/window panels, glazed panes keep
  their own alpha, room fill opacity reaches the floor slab, and glass
  furniture parts are translucent.
- The WebGL view draws the floor background image with its fit, opacity and
  dark-mode image/inversion, and `sunDimming` dims the scene lights with the
  sun elevation.
- The WebGL aria label no longer says "move around" when a card uses WebGL
  without `navigation3d`; it describes turn/tilt and pan.

## 0.0.23

### OrbitControls-style 3D navigation with inertia

- The WebGL 3D hand follows three.js OrbitControls (the control used by
  HomeSmartMesh/web_three_interface): one finger or the left button orbits
  the house in both axes (across turns, down tilts towards the floor, up
  flattens), two fingers move it and pinch to zoom, and the right button or
  Shift/Ctrl/Meta + left-drag moves the picture. A one-finger drag no longer
  does the same as two fingers.
- Turn and tilt use OrbitControls' height-based speed, so the gesture feels
  the same on a phone and on a desktop. A fast flick glides briefly and
  eases out (damping), only while the camera is moving.
- The SVG 3D view (`navigation3d`) goes back to turning the house on a
  one-finger or left-button drag; two fingers move it and pinch to zoom, and
  the page keeps vertical scroll (`touch-action: pan-y`). Full up/down tilt
  needs the WebGL renderer (`renderer: webgl`).

## 0.0.22

### One-finger drag moves the picture in SVG 3D too

- The SVG 3D view (`navigation3d`) still turned the house left/right on a
  one-finger or left-button drag. Now the drag moves the picture in x and y
  along the pointer, the same as the WebGL 3D view and the 2D navigation.
- Right-drag and two fingers moving together still move the picture, and two
  fingers pinch to zoom. After a pinch, the remaining finger keeps moving it.
- The SVG 3D view claims the whole touch gesture (`touch-action: none`) so a
  one-finger drag can also move vertically; `navigation2d` keeps `pan-y` for
  page vertical scrolling.
- Turning the SVG 3D plan stays available through the view controls' rotate
  buttons.

## 0.0.21

### Natural 3D WebGL gestures

- A one-finger drag (or a left-button drag) now moves the WebGL picture in x
  and y along the pointer, at one screen pixel per pixel dragged, instead of
  turning and tilting the camera.
- Right-drag and two fingers moving together keep moving the picture; two
  fingers spreading or closing pinch-zoom it and leave one remaining finger
  dragging on without a freeze.
- Wheel up and trackpad pinch spreading zoom in (the same direction as the SVG
  view), and Safari's own trackpad pinch now zooms the WebGL camera too.
- A drag no longer triggers the device under it on release.

## 0.0.20

### Typecheck fix for the hidden-card WebGL test

- Renamed the unused canvas parameter in the new `card-layout` test stub so
  `npm run typecheck` (and the Validate workflow) passes. Behaviour is the same
  as 0.0.19.

## 0.0.19

### WebGL starts when a hidden card gains a size

- A WebGL card mounted with zero size (for example in a dashboard view that is
  hidden at first) now watches its box and mounts the 3D layer as soon as the
  box gets a size. Before, the loading bar stayed until a touch or drag forced
  another render.
- Returning to the tab also mounts a pending WebGL layer and finishes a pending
  reveal, and a canvas replaced while the WebGL chunk was loading triggers a
  new render instead of leaving the loading bar up.

## 0.0.18

### Editor workspace tests cover the Device tab

- Updated the editor workspace browser tests for the furniture **Device** tab:
  its field is included in the reachable set and keyboard navigation moves
  from Properties to Device, then to Sensors.

## 0.0.17

### Furniture Device tab

- The **Device** tab now appears in a furniture piece's inspector, so the device
  icon, size, state/name label and default tap action options added in 0.0.16
  are reachable instead of only existing in the form schema.

## 0.0.16

### WebGL shows at once, remembers the view, and furniture can act as a device

- The WebGL canvas is no longer hidden behind the loading opacity. On phones it
  could look blank after the loading bar until the first touch; the card now
  keeps the canvas visible and draws a fresh frame when the view is revealed and
  when the app comes back to the foreground.
- Each plan remembers the last viewer position in local storage (WebGL turn,
  tilt, zoom and target; SVG turn and free zoom), so leaving the dashboard or
  closing the app resumes where you left the 3D. Reset view clears it.
- New **Device** mode for furniture (`device: true`): keep the TV or appliance
  drawing and give it device properties. The round control shows the entity's
  state-aware icon, with an optional `icon` and `iconSize` (a larger circle for
  a big appliance), an optional state/name label, and the device's default tap
  action (toggle, or more-info) — the TV can show on/off and open its controls.

## 0.0.15

### WebGL matches the SVG view, and a loading bar hides the first paint

- The WebGL 3D view now draws doors and windows cut into the walls, with glass
  panes and opening panels, instead of solid walls.
- Wall, furniture, opening and room colours are resolved from the live CSS
  before reaching three.js. On phones this fixes the walls and objects turning
  the same green (or another room's colour) because skin/theme `var()` colours
  were not understood.
- A centred loading bar now shows until the plan is ready. The plan and its
  device badges stay hidden until the first paint (and, in WebGL, until its
  extra file has loaded and the first frame is drawn), so switches and
  temperature readers no longer float over an empty view.

## 0.0.14

### Tall 3D view on a phone held upright

- The SVG 3D view now fills a tall stage on a portrait phone, like the WebGL
  view already did, instead of shrinking to a 16:9 strip. The drawing stays
  fitted and centred in the box.
- The tall stage applies to portrait screens up to 900px wide, so tablets and
  large phones get it too. The flat 2D view keeps the plan's own ratio.

## 0.0.13

### One top block: title, floor buttons and zoom controls

- The title row now sits directly under the dashboard tabs. The compact title
  (`compactHeader: true`) joins it as a chip on the left, with the floor buttons
  on the right. Empty gaps between the title row, the view controls and the plan
  are removed.
- The zoom `+` and `−` buttons move into the `view-controls` row when that row
  is shown, instead of floating over the drawing. Without view controls they
  keep their corner on the plan.

## 0.0.12

### Floor buttons stay visible over a zoomed room

- A zoomed room could paint over the new title row. The title row now stays above
  the drawing, so the floor buttons remain visible and tappable while zoomed.

## 0.0.11

### A card that fits the screen

- The title and the floor buttons share one top row (title left, buttons right),
  and the view controls move to their own row above the plan. Floor buttons no
  longer cover the drawing. A switcher placed with `floorSwitcher.x`/`y` stays on
  the plan where the author put it.
- Buttons adapt to the screen: the title shortens on narrow cards, the floor
  buttons wrap and the view controls keep their compact phone layout.
- The card never grows taller than the viewport. Override the limit with
  `--fp-card-max-height`.
- WebGL 3D fills the box the card gives it instead of keeping the canvas ratio:
  on a phone held upright it is tall, not 16:9. The camera and the HTML overlay
  follow the measured box, including orientation changes.

## 0.0.10

### Faster WebGL orbit

- Turning the house no longer rebuilds the scene, the SVG plan or the
  framebuffer on every pointer move. Only the camera and the overlay move, so
  the view follows the hand.
- The SVG plan is not built at all in this view. A room can no longer be tapped
  there; devices still toggle.

## 0.0.9

### WebGL 3D view

- New `renderer: "webgl"`: the 3D view drawn with three.js and a real orbit
  camera. Drag turns and tilts the house, right-drag or two fingers move it,
  wheel or pinch zooms, and the badges and labels follow the camera.
- It draws room slabs, walls and furniture. Openings, roofs, the floor image and
  daylight are not drawn yet; room zoom does not apply. The SVG view stays the
  default and the fallback.

## 0.0.8

### Navigation in both views

- The picture moves freely at any zoom, also at 1×, up to half a card past its edge,
  like a 3D viewer (`navigation3d`).
- The 2D view can navigate too, with two fingers, the wheel, a drag and the +/− buttons
  (`navigation2d`, new). A card can carry both options.

## 0.0.7

### 3D navigation

- Drag to turn the house in the 3D view, like a 3D viewer.

## 0.0.6

### 3D navigation

- Pinch, wheel zoom about the cursor, drag to pan, and +/− buttons in the 3D view (`navigation3d`).

### WebGL hero layer

- Optional WebGL hero layer for 3D views (`heroes: true`), loaded as a separate chunk.

## 0.0.4

### Floors overview

- See every floor of the house in one 3D view (`overview`), each floor under its
  own roof. Equipment on a roof keeps its readings and its panels.
- Callout panels can anchor to a roof, so a rooftop sensor keeps its panel in the
  overview.

### Configurable sensor lists

- Choose which figures a floor summary shows (temperature, humidity, presence,
  lights, windows) in **Project → Plan → Floor summaries**.
- Set a custom badge text per floor, and exclude sensors you do not want counted.
- Callout panels take `maxWidth` and `fontSize`, so a list fits a phone screen.
- **Room order** in the editor sets the order room focus visits rooms.

### 3D doors and stairs

- A door leaf is a 4 cm slab in its frame. Shut, it stands ajar at 25° so it reads
  as a door; open, it swings to the angle its entity reports.
- Stairs have treads, risers and two side stringers that follow the slope.
- A new `overview` option draws all floors and roofs in one 3D view.
- The stairs model and the 3D symbols accept an optional `rise` on a `box` part.

### Editor: grid and units

- The grid says the real measure of one square, and draws a larger multiple when
  the squares are too small to read.
- **Units** (`mm`, `cm`, `m`, `in`, `ft`) changes every length the editor shows and
  accepts. The config keeps canvas units, so switching units never moves a wall.

### Configuration fixes

- **Badge group**: **Height above floor** is saved again, and a save merges into
  the stored object instead of rebuilding it, so other keys survive.
- The card height follows the canvas instead of a fixed value.
- History replay: **Replay window** and **Playback speed** have controls, and
  switching replay off keeps `numericSteps` and `debug`.
- Editor controls added for the remaining options: floor summary metrics and
  decimals, summary text and excluded sensors, room order, and skylight drop.
