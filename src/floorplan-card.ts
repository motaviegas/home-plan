import { windowPanes, paneOpening } from "./window-panes";
import { gainMatrix, lightLayerPaints, overlayPaints } from "./light-layers";
import { followPositions } from "./follow-room";
import { FurnitureModelCache } from "./furniture-model-cache";
import { furnitureModelBounds, normalizeElevationFrom } from "./symbol-model";
import { LitElement, html, css, svg, nothing, type TemplateResult, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { repeat } from "lit/directives/repeat.js";
import { keyed } from "lit/directives/keyed.js";
import { validateYCoordinates } from "./config-coordinates";
import { floorSwitcherClasses, floorSwitcherStyles } from "./floor-switcher";
import { isBlankPlan, isInCardPicker, pickerPreviewConfig, pickerPreviewHass } from "./picker-preview";
import type {
  HomeAssistant,
  FloorplanCardConfig,
  FloorItem,
  FloorText,
  Floor,
  Furniture,
  ActionConfig,
  Area,
  OverlayScale,
  RenderHass,
  Wall,
  Roof,
  AreaPoint,
  FloorInfoPanel,
} from "./types";
import { floorPanels } from "./types";
import {
  nearestPanelArea,
  resolvePanelAnchor,
  computeLeaderLinePath,
  resolvePanelMetrics,
} from "./floor-panels";
import {
  computeFloorSummary,
  floorHaEntityIds,
  floorSummaryShown,
} from "./floor-summary";
import { buildRenderHass } from "./replay-history/render-state-service";
import "./replay-history/history-timeline";
import "./replay-history/replay-panel";
import { cssColor, cssColorOr, cssNumber, cssIdent, cssEntityId, contrastText } from "./css-safe";
import { paletteStyle, paletteKey, resolvePaletteColor } from "./palette";
import { roomTintPaints, roomTintScheme, roomTintsOf } from "./room-tints";
import {
  DEFAULT_WIDTH,
  DEFAULT_HEIGHT,
  DEFAULT_ITEM_SIZE,
  DEFAULT_TEXT_SIZE,
  DEFAULT_RIPPLE_SIZE,
  DEFAULT_RIPPLE_DIRECTION,
  DEFAULT_RIPPLE_WIDTH,
  DEFAULT_AREA_LABEL_SIZE,
  MIN_TOUCH_TARGET,
  FURNITURE_ICON_SIZE,
  FURNITURE_ICON_GLYPH,
  DEFAULT_SUN_MIN,
  DEFAULT_SUN_MAX,
  DEFAULT_PANEL_FONT_SIZE,
  panelFontSize,
  panelMaxWidth,
  PRESS_SCALE,
  PRESS_IN_MS,
  PRESS_OUT_MS,
  getFloors,
  getFloorRoofs,
  resolveFloorLevel,
  trackerPresenceDetected,
  newPlanConfig,
  FURNITURE_COLOR,
} from "./types";
import {
  WALL_THICKNESS,
  renderOpening,
  openingMotion,
  openingHitSize,
  renderWallMask,
  imageFitRatio,
  floorImage,
  hassDarkMode,
  sunBrightness,
  resolveOpeningAmount,
  resolveOpeningTilt,
  TILT_CLEAR_FRACTION,
  openingIsActive,
  openingActionForGesture,
  openingIsPressable,
  areaActionForGesture,
  areaHasActions,
  areaZoomGesture,
  openingHasTwoLeaves,
  secondLeafOf,
  shutterAmount,
  shutterStyleOf,
  shutterActive,
  shutterMarkPoint,
  shutterMarkIcon,
  shutterMarkNormal,
  openingMarkPoint,
  openingMarkIcon,
  openingMarkNormal,
  hasOpeningMark,
  SHUTTER_MARK_PIXEL_OFFSET,
  SHUTTER_MARK_SIZE,
  SHUTTER_MARK_ICON_SIZE,
  hasShutterMark,
  entityStateText,
  entityNameText,
  renderRipple,
  renderFurniture,
  shownPieces,
  furnitureColor,
  furnitureAccessibleName,
  furnitureActionForGesture,
  furnitureFloorTarget,
  renderTracker,
  renderArea,
  renderAreaBorder,
  renderDeadSpace,
  renderDeadSpaceHatch,
  areaColor,
  glowPaint,
  lightBadgePaint,
  renderGlow,
  renderStripLine,
  stripRun,
  renderGlowMask,
  renderSunDimMask,
  wallsLightPassesThrough,
  wallsThatBlock,
  isRailing,
  openingClearFraction,
  glowClearSpan,
  areaLabelPoint,
  trackerSensorReading,
  entityIsActive,
  itemBadgeLabel,
  textLabel,
  resolveStateColor,
  itemRawValue,
  badgeContentOf,
  badgePictureOf,
  badgeFillFraction,
  renderBadgeFill,
  badgeValue,
  badgeValueSize,
  pressEffectOf,
  labelPositionOf,
  offlineStyleOf,
  itemIsOffline,
  itemHiddenWhenInactive,
  itemHiddenUntilZoomed,
  itemBadgeHidden,
  itemLabelSize,
  itemLabelColor,
  areaLabelFontSize,
  wallStrokeStyle,
  dividerStrokeStyle,
  normalizeOverlayScale,
  normalizeOverlayMinWidth,
  overlayLength,
  renderSunlight,
  renderOutdoorSunlight,
  outdoorZoneDefaultColor,
  cloudCover,
  cloudCoverEntityOf,
  sunThroughCloud,
  moonlightOf,
  moonlightOn,
  MOON_LIGHT_COLOR,
  MOON_TICK_MS,
  type SunlightOptions,
  floorSunLight,
  sectionFacingOf,
  sunlightStrengthOf,
  sunReachScale,
  sunIsPinned,
  SUN_REACH,
  SUN_LIGHT_COLOR,
  SUN_SHADE_COLOR,
  hassRenderInputsChanged,
  collectNamedEntities,
  collectWatchedEntities,
  resolveItemIcon,
  resolveIconAnimation,
  itemIconSize,
  resolvePlanRotation,
  overlayAngle,
  textOverlayAngle,
  subscribeOrientation,
  rotatedCanvasSize,
  floorSwitcherAnchor,
  rotatePlanAngle,
  rotatePlanPoint,
  planRotationTransform,
  areaZoomTransform,
  resolveAreaZoom,
  zoomedOverlayScale,
  IDENTITY_ZOOM,
  type AreaZoomTransform,
  wallThickness,
  RAILING_WEIGHT,
  polygonCentroid,
  pointInPolygon,
  type OpeningStyle,
} from "./render";
import {
  GLASS_OPACITY,
  normalizeProjection,
  normalizeWallHeight,
  normalizeWallOpacity,
  projectedCanvasSize,
  projectPlanPoint,
  projectPlanDirection,
  planProjectionTransform,
  elevationShift,
  wallSolids,
  openingWallHeight,
  wallHeadroom,
  furnitureSolid,
  furnitureSectionHeight,
  renderIsoSolids,
  FURNITURE_HEIGHT_FRACTION,
  OUTDOOR_WALL_HEIGHT_MULTIPLIER,
  shiftIsoSolidZ,
  roofSolids,
  defaultRoofHeight,
  type DisplayFrame,
  type IsoSolid,
} from "./projection";
import { openingSolids } from "./projection-openings";
import { downloadLineArtSvg } from "./line-art-export";
import { LINE_INK, lineArtStyles, normalizeAppearance, solidEdgeRenderer, type PlanAppearance } from "./line-art";
import { renderViewControls, viewControlStyles } from "./view-controls";
import { AmountTween, OPENING_TWEEN_MS, rafTweenFrames } from "./opening-tween";
import { RotationTween } from "./rotation";
import { focusOrder, normalizeRoomFocus, stepFocus } from "./room-focus";
import { clampView, isWholePlan, MAX_PLAN_ZOOM, NAVIGATION_MARGIN_PCT, panBy, pastPanThreshold, stepZoom, zoomAt } from "./plan-zoom";
import { clearPlanView, packOrbit, planViewKey, readPlanView, unpackOrbit, writePlanView, type PlanViewMemory } from "./view-memory";
import { orbitDirection, orbitFit, orbitInertiaDecay, orbitPan, orbitProject, orbitRotate, orbitZoom, type OrbitState } from "./webgl3d/orbit";
import { boxPrism, segmentPrism, type WebglPrism, type WebglScene } from "./webgl3d/scene";
import type { WebglLayerHandle } from "./webgl3d/layer";
// Types only. The hero layer itself is a separate chunk and must never be
// imported for real here, or three.js would land in every dashboard's bundle.
import type { HeroFrame, HeroPropSpec } from "./hero/hero-geometry";
import type { HeroLayerHandle, HeroViewport } from "./hero";
import {
  type GestureLike,
  GESTURE_TAIL_MS,
  gestureAnchor,
  gestureSample,
  type PinchAnchor,
  pairSample,
  pinchAnchor,
  pinchFromPoints,
  pinchScaled,
  PointerPair,
  sameView,
  orbitAngle,
  wheelSample,
} from "./plan-gestures";
import type { SVGTemplateResult } from "lit";
import { findSymbol, symbolCatalog } from "./symbols";
import { deadSpacesCached } from "./dead-space";
import { overviewLevelOffset, overviewStack } from "./overview";
import type { Opening } from "./types";
import {
  skinAttribute,
  skinPalettes,
  skinTokens,
  SKIN_ACCENT,
  SKIN_PAPER,
  SKIN_TEXT,
  SKIN_WALL,
} from "./skins";
import {
  actionForGesture,
  defaultItemAction,
  executeAction,
  gestureDoesSomething,
  hasAction,
  itemIsInteractive,
} from "./actions";
import { actionHandler } from "./action-handler";
import { renderAmbientDaylightLayer } from "./ambient-daylight-integration";
import {
  rectAreaSideWalls,
  isSameWallSegment,
  isAreaCoveredByUpper,
} from "./editor-geometry";
import {
  autoLabelKey,
  intersectBoxes,
  measureLabelScene,
  rectToBox,
  type LabelSide,
} from "./label-placement";
import { ReplayControllerImpl } from "./replay-history/replay-controller";
import { createReplayPanelProps, renderReplayPanel } from "./replay-history/replay-panel";
import {
  isFurnitureVisible,
  isItemVisible,
  collectConditionMediaQueries,
  hasLocationConditions,
  hasTimeConditions,
  TIME_CONDITION_TICK_MS,
} from "./furniture-visibility";

/**
 * Which floor each plan was last viewed on, keyed by its floor-id set (issue
 * #81). Home Assistant's card editor **recreates** the preview element on
 * every config change, so per-instance view state alone is lost on each
 * keystroke and the preview snaps back to the default floor — making an
 * upstairs plan almost uneditable. Module-level so it survives that
 * re-creation, keyed by content so unrelated cards never share a floor.
 *
 * Deliberately not persisted: it is view state, never written to the config.
 */
const lastViewedFloor = new Map<string, string>();

/** Canvas units between a hidden-icon piece and its keyboard focus ring (#362). */
const FURNITURE_FOCUS_PAD = 3;

/** A press on the plan that may become a drag: a pan, or a turn in the 3D view. */
interface PlanDrag {
  id: number;
  x: number;
  y: number;
  from: AreaZoomTransform;
  w: number;
  h: number;
  plan: HTMLElement;
  dragging: boolean;
  /** What the drag does: orbit the 3D view, or pan the zoomed plan. */
  mode: "pan" | "orbit";
  /** The rotation the orbit started from, in degrees. */
  fromRot: number;
  /** The angle the orbit has reached; written on the next frame and on release. */
  angle?: number;
  view?: AreaZoomTransform;
}

/** Content key for {@link lastViewedFloor} — the plan's floor ids, in order. */
function floorMemoryKey(floors: readonly Floor[]): string {
  return floors.map((f) => f.id).join("|");
}

/** Masonry size units and Sections grid rows the default 5:3 canvas fills. */
const DEFAULT_CARD_SIZE = 6;
const DEFAULT_GRID_ROWS = 8;
/** A plan can reserve a lot of rows, but not an unbounded amount of them. */
const MAX_GRID_ROWS = 24;

/**
 * The space a dashboard must reserve for the plan, from the canvas it draws.
 *
 * The plan keeps its own aspect ratio (`width` × `height`), so a portrait plan
 * is taller than the default 5:3 one and needs more room: the same drawing at
 * the same width. Reporting a constant instead — which this card used to do —
 * leaves the card taller than the slot the dashboard reserved for it, and the
 * drawing then paints over whatever sits below it. In edit mode that is the
 * next card's edit button, which is why the button looked hidden under other
 * elements and why resizing the card or viewing it on a phone changed it.
 */
function reservedFor(width: unknown, height: unknown, base: number, min: number): number {
  const w = cssNumber(width, DEFAULT_WIDTH);
  const h = cssNumber(height, DEFAULT_HEIGHT);
  if (!(w > 0) || !(h > 0)) return base;
  const rows = Math.round((base * h * DEFAULT_WIDTH) / (w * DEFAULT_HEIGHT));
  return Math.max(min, Math.min(MAX_GRID_ROWS, rows));
}

/** Masonry size (~50px) for a canvas of these dimensions. */
export function cardSizeFor(width: unknown, height: unknown): number {
  return reservedFor(width, height, DEFAULT_CARD_SIZE, 2);
}

/** Sections grid rows (~56px) for a canvas of these dimensions. */
export function gridRowsFor(width: unknown, height: unknown): number {
  return reservedFor(width, height, DEFAULT_GRID_ROWS, 4);
}

/** How long an overlay (Floor.overlays) takes to fade in or out. */
/** The animation class of a light-layer paint (FloorLightLayer.pulse / flicker). */
function motionClass(p: { pulse?: boolean; flicker?: boolean }): string {
  return p.pulse ? "fp-pulse" : p.flicker ? "fp-flicker" : "";
}
const OVERLAY_FADE_MS = 600;
/**
 * Light layers add with `mix-blend-mode: plus-lighter`. A browser without it
 * would draw the mostly-black pictures over the plan, so they are skipped.
 */
const PLUS_LIGHTER = typeof CSS === "undefined" || typeof CSS.supports !== "function"
  ? true
  : CSS.supports("mix-blend-mode", "plus-lighter");

@customElement("home-plan-card")
export class FloorplanCard extends LitElement {
  private readonly _furnitureModelCache = new FurnitureModelCache();
  private static _nextWallMaskId = 0;
  private static _nextGlowId = 0;

  @property({ attribute: false }) public hass?: HomeAssistant;
  @state() private _config?: FloorplanCardConfig;
  /** View-state: which floor is shown. Never persisted to config. */
  @state() private _activeFloorId?: string;
  /** View-state: which area (if any) the plan is zoomed in to. Never persisted. */
  @state() private _zoomedAreaId?: string;
  /**
   * View-state: a free zoom and pan (issue #446, `zoomControls`), overriding
   * the room framing while set. Started from whatever is on screen — the whole
   * plan or a room — so "+" steps on from a room rather than jumping. Cleared
   * whenever the room or the floor changes; never persisted.
   */
  @state() private _viewZoom?: AreaZoomTransform;
  /** A drag or a wheel zoom is in progress: the zoom transition is off so the plan tracks the pointer. */
  @state() private _panning = false;
  /** The transform this render applied — what "+", a drag or the wheel start from. */
  private _shownZoom: AreaZoomTransform = IDENTITY_ZOOM;
  /** The press that may become a pan, from pointerdown until it lifts. */
  private _pan?: PlanDrag;
  private _panFrame?: number;
  /** Overlays shown on the last render, and when the others were hidden (for the fade). */
  private _overlayShown = new Set<string>();
  private _overlayHiddenAt = new Map<string, number>();
  /** What the last render drew, handed from render() to updated(). */
  private _overlayFrame: { key: string; shown: boolean }[] = [];
  private _overlayFadeTimer?: ReturnType<typeof setTimeout>;
  /** Fingers down on the plan (touch only), for the two-finger pinch. */
  private _touches = new Map<number, { x: number; y: number }>();
  /** A two-finger pinch in progress: where it started and the view it started from. */
  private _pinch?: {
    a: number;
    b: number;
    d0: number;
    m0: { fx: number; fy: number };
    from: AreaZoomTransform;
    plan: HTMLElement;
    left: number;
    top: number;
    w: number;
    h: number;
    view?: AreaZoomTransform;
  };
  /** Set as a drag ends, so the click the browser sends after it reaches nothing underneath. */
  private _swallowClick = false;
  private _wheelView?: AreaZoomTransform;
  private _wheelFrame?: number;
  private _wheelIdle?: ReturnType<typeof setTimeout>;
  /**
   * 3D navigation (`navigation3d`): the live touch points of a pinch. Kept for
   * the whole gesture, because it is what says "the second finger has arrived"
   * (start a pinch), "a third one has" (ignore it) and "one is still down"
   * (carry on as a plain drag rather than freezing).
   */
  private _pinchPts = new PointerPair();
  /**
   * WebGL 3D (`renderer: "webgl"`): the orbit camera, the layer that draws it,
   * the scene the last render built, and the live pointers of a gesture. The
   * camera is viewer state, like `_viewZoom`: it resets with the view, not with
   * the configuration.
   */
  private _orbit?: OrbitState;
  private _webgl?: WebglLayerHandle;
  private _webglScene?: WebglScene;
  private _webglSig = "";
  private _webglSceneRef?: WebglScene;
  private _webglMounting = false;
  /** The box aspect the WebGL view last measured, for the camera fit and overlay. */
  private _webglAspect?: number;
  private _webglResize?: ResizeObserver;
  private _webglBox?: Element;
  /** This update only moves the camera: keep the scene and the SVG out of it. */
  private _orbitOnly = false;
  private _webglUnavailable = false;
  /** Initial paint gate: true until the drawing (and WebGL layer, if any) is ready. */
  @state()   private _loading = true;
  private _revealToken = 0;
  private _revealFrame?: number;
  /** localStorage key for this plan's remembered camera/turn/zoom. */
  private _viewKey = "";
  private _viewRestored = false;
  private _rememberTimer?: ReturnType<typeof setTimeout>;
  private _webglRedrawFrame?: number;
  private _orbitDrag?: {
    id: number;
    x: number;
    y: number;
    moved: boolean;
    /** Orbit the camera (one finger / left button) or move the target. */
    mode: "rotate" | "pan";
    /** Smoothed pointer speed, CSS px per ms, for the release glide. */
    vx: number;
    vy: number;
    /** Last pointermove time, performance.now() ms. */
    t: number;
  };
  private readonly _orbitPts = new Map<number, { x: number; y: number }>();
  private _orbitPinch?: { distance: number; radius: number; mx: number; my: number };
  /** Camera radius when a Safari trackpad pinch started. */
  private _orbitGestureRadius?: number;
  private _orbitFrame?: number;
  /** Post-release glide (OrbitControls damping feel), active only while moving. */
  private _orbitInertia?: { mode: "rotate" | "pan"; vx: number; vy: number; viewH: number; last: number };
  private _orbitInertiaFrame?: number;
  /** Where the current pinch started: the view, the fingers and the box. */
  private _pinchAnchor?: PinchAnchor;
  /** The view a pinch or a Safari gesture has reached but not committed yet. */
  private _navView?: AreaZoomTransform;
  private _navFrame?: number;
  /**
   * Until when (`Date.now()`) the wheel is ignored after a WebKit gesture.
   * macOS Safari 15+ can report one trackpad pinch twice — as `gesturechange`
   * and again as ctrl+wheel — and the wheel copy must not apply a second time.
   * A tail rather than a flag because the copy may arrive after `gestureend`.
   */
  private _gestureUntil = 0;
  
  /** Viewer choices stay local to this card; the editor owns saved defaults. */
  @state() private _viewOverride?: "2d" | "3d";
  @state() private _appearanceOverride?: PlanAppearance;
  private readonly _rotation = new RotationTween(rafTweenFrames, () => this.requestUpdate("_rotation"));
  /** The dwell between rooms while `roomFocus.interval` is cycling. */
  private _focusTimer?: ReturnType<typeof setTimeout>;
  /** The interval {@link _focusTimer} was armed with, to notice a config that changes it. */
  private _focusTimerMs = 0;
  private readonly _wallMaskId = `fp-wall-mask-${FloorplanCard._nextWallMaskId++}`;
  /**
   * Eased travel for the standing panels (issue #261). The flat view leaves
   * this to a CSS transition; a projected panel is rebuilt from its travel
   * every render, so the number itself is what has to move.
   */
  private readonly _openingTween = new AmountTween(rafTweenFrames, () => this.requestUpdate());
  /** Prefix for this card's glow gradient ids, unique per instance (issue #6). */
  private readonly _glowIdBase = `fp-glow-${FloorplanCard._nextGlowId++}`;
  /** Entity ids this plan actually displays; used to skip irrelevant hass updates. */
  private _watchedEntities: Set<string> = new Set();
  /**
   * Entities that only appear in an accessible name (issue #284). Kept apart
   * from `_watchedEntities` on purpose — see `collectNamedEntities`.
   */
  private _nameEntities: Set<string> = new Set();
  /**
   * The side each `labelPosition: auto` label was given (keyed by
   * {@link autoLabelKey}), and what that choice was made from. Plain fields,
   * not `@state`: a new choice asks for one render itself, and nothing else
   * should invalidate one.
   */
  private _autoSides = new Map<string, LabelSide>();
  /**
   * Badge pictures that failed to load (issue #420), by URL, so the badge
   * falls back to its icon and stays there across re-renders instead of
   * retrying a broken image every state change. Keyed by URL, so a picture
   * that changes gets a fresh try.
   */
  private _failedPictures = new Set<string>();
  /** Bumped by every setConfig — the cheap "the plan changed" half of the layout key. */
  private _configSerial = 0;
  /** This render's layout inputs, and the ones the current sides were measured from. */
  private _autoLayoutBase = "";
  private _autoLabelSig: string[] = [];
  private _autoLayoutKey?: string;
  /** Whether this render can place auto labels at all (not under the 3D view, not mid-turn). */
  private _autoLabelsMeasurable = false;
  private _autoResize?: ResizeObserver;
  /** The `.plan` element `_autoResize` is watching. */
  private _autoResizeTarget?: HTMLElement;
  /** Watches `.stage` for engines whose `100cqh` reads 0 (issue #406); see `_watchPlanFit`. */
  private _fitResize?: ResizeObserver;
  private _fitTarget?: Element;
  /**
   * Entities the floor summaries find through linked HA areas and floors
   * (issue #234), per floor id. Read from the HA registries, so recomputed
   * when the config or a registry changes, not on every render.
   */
  private _summaryHaEntities = new Map<string, string[]>();
  /** What {@link _summaryHaEntities} was computed from. */
  private _summaryDiscoveryInputs?: readonly unknown[];
  /** `_watchedEntities` plus every discovered summary entity: what a render reads. */
  private _renderEntities: Set<string> = new Set();
  private readonly _replayController = new ReplayControllerImpl({
    getConfig: () => this._config,
    getHass: () => this.hass,
    getActiveFloorId: () => this._activeFloorId,
    requestUpdate: () => this.requestUpdate(),
  });

  private _syncHistoryServiceContext(): void {
    this._replayController.syncHistoryServiceContext();
  }

  /**
   * What a cached history window depends on: the replay settings, and the set
   * of entities a window is fetched for. Everything else in the config can
   * change without invalidating what history was already loaded.
   */
  private _lastReplayCacheKey?: string;
  private _replayCacheKey(): string {
    const r = this._config?.historyReplay;
    return JSON.stringify([
      r?.enabled ?? false,
      r?.lookbackSeconds ?? null,
      r?.defaultSpeed ?? null,
      [...this._watchedEntities].sort(),
    ]);
  }

  /**
   * Whether the screen is portrait, for the per-orientation rotations (issue
   * #237). `undefined` until asked, and where there is nothing to ask —
   * `resolvePlanRotation` reads that as "no orientation known" and stays on
   * the plain `rotation` rather than guessing.
   */
  @state() private _portrait?: boolean;
  /** Undoes the orientation subscription; set while connected (issue #237). */
  private _unsubscribeOrientation?: () => void;
  private _unsubscribeMotion?: () => void;
  // Takes the narrowest thing it uses, so it fits both a `MediaQueryList` read
  // directly on load and the `change` event that follows.
  private readonly _onOrientation = (e: { matches: boolean }): void => {
    if (this._portrait !== e.matches) this._rotation.finish();
    this._portrait = e.matches;
  };

  /**
   * True while this card is a tile in Home Assistant's card picker showing the
   * sample plan (issue #434). Set once, on connecting there with a blank plan.
   */
  private _pickerPreview = false;

  /**
   * The WebGL hero layer (`heroes: true`), once it has loaded. Deliberately not
   * reactive: the layer draws itself, and a Lit render per pointer move would
   * be a render per pixel. See `_syncHeroLayer`.
   */
  private _hero?: HeroLayerHandle;
  /** A mount is in flight, so a second update cannot build a second renderer. */
  private _heroMounting = false;
  /**
   * Set once, when there is no WebGL2 or the chunk cannot load. Never retried:
   * the SVG already draws every piece, so there is nothing a retry would add —
   * and a failed chunk fetch on every update would be a request storm.
   */
  private _heroUnavailable = false;
  /** What the loaded layer is showing, and what it last drew. */
  private _heroKey = "";
  private _heroSig = "";

  public connectedCallback(): void {
    super.connectedCallback();
    // The picker's tile draws a sample plan instead of an empty canvas. Only
    // the drawing changes: the config the picker hands to a picked card is
    // its own object, so a new card still starts empty.
    if (!this._pickerPreview && isInCardPicker(this) && isBlankPlan(this._config)) {
      this._pickerPreview = true;
      this.setConfig(pickerPreviewConfig(this._config));
      if (this.hass) this.hass = pickerPreviewHass(this.hass);
    }
    if (typeof window !== "undefined") window.addEventListener("pagehide", this._onPageHide);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", this._onVisibilityChange);
    this._syncMoonClock();
    this._syncTimeClock();
    // Subscribed unconditionally rather than only when an override is set:
    // the config can change under a live card, and a query that is listened
    // to but never read costs nothing.
    if (typeof window === "undefined" || !window.matchMedia) return;
    const q = window.matchMedia("(orientation: portrait)");
    // Read first, subscribe second — deliberately in that order. The initial
    // read is what gets the rotation right on load, and it works even on a
    // WebView that offers no subscription at all, so the worst case is a plan
    // that is correct until the device is turned rather than one that is wrong.
    this._onOrientation(q);
    this._unsubscribeOrientation = subscribeOrientation(q, this._onOrientation);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) this._rotation.finish();
    this._unsubscribeMotion = subscribeOrientation(motion, (e) => {
      if (e.matches) this._rotation.finish();
    });
    this._syncScreenMediaSubscriptions();
  }

  public setConfig(config: FloorplanCardConfig): void {
    // Cheap shape assertions so malformed YAML surfaces as HA's error card
    // instead of a render crash deep inside the SVG.
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    const raw = config as Record<string, unknown>;
    // A key with an empty YAML value ("trackers:") parses to null — treat it
    // as unset like the ?? defaults always have, not as malformed.
    for (const key of ["walls", "openings", "items", "texts", "furniture", "trackers", "areas", "floors"]) {
      if (raw[key] != null && !Array.isArray(raw[key]))
        throw new Error(`Invalid configuration: "${key}" must be a list`);
    }
    for (const key of ["width", "height", "grid", "rotation", "rotationPortrait", "rotationLandscape", "wallHeight", "wallOpacity"]) {
      if (raw[key] != null && typeof raw[key] !== "number")
        throw new Error(`Invalid configuration: "${key}" must be a number`);
    }
    validateYCoordinates(config);
    const previous = this._config;
    if (previous?.view !== config.view || previous?.projection !== config.projection) {
      this._rotation.finish();
      this._viewOverride = undefined;
    }
    if (previous?.appearance !== config.appearance) this._appearanceOverride = undefined;
    if (["rotation", "rotationPortrait", "rotationLandscape"].some((key) =>
      previous?.[key] !== config[key])) this._rotation.jump(0);
    // A new renderer or a new canvas is a new camera: the old orbit framed a
    // different plan, so it is dropped rather than carried over.
    if (previous?.renderer !== config.renderer || previous?.width !== config.width || previous?.height !== config.height)
      this._orbit = undefined;
    // A view only outlives a config change while something can still open it.
    if (!config.zoomControls && config.navigation3d !== true && config.navigation2d !== true)
      this._viewZoom = undefined;
    if (!config.showViewControls) {
      this._viewOverride = undefined;
      this._appearanceOverride = undefined;
      this._rotation.jump(0);
    }
    this._config = {
      ...config,
      width: config.width ?? DEFAULT_WIDTH,
      height: config.height ?? DEFAULT_HEIGHT,
      walls: config.walls ?? [],
      openings: config.openings ?? [],
      items: config.items ?? [],
      texts: config.texts ?? [],
      furniture: config.furniture ?? [],
    };
    this._watchedEntities = collectWatchedEntities(this._config);
    this._nameEntities = collectNamedEntities(this._config);
    this._configSerial++;
    // A new config is a fresh start for the plan-fit fallback: the next update
    // checks the stage again and only falls back if the plan still has no size.
    this._resetPlanFit();
    this._summaryDiscoveryInputs = undefined;
    this._syncSummaryDiscovery();
    this._syncMoonClock();
    this._syncTimeClock();
    this._syncHistoryServiceContext();
    this._replayController.clearConfigColorCache();
    // HA calls setConfig on every keystroke in the config box. Clearing the
    // history cache unconditionally meant one history query per character for
    // anyone with replay enabled, so only drop it when something replay
    // actually depends on has changed.
    const replayKey = this._replayCacheKey();
    if (replayKey !== this._lastReplayCacheKey) {
      this._lastReplayCacheKey = replayKey;
      this._replayController.historyService().clearCache();
    }
    // A plan not showing the replay panel has no clock to run, and nothing on
    // screen to stop one with. `enabled` in the config means the control is
    // offered, not that the card hands the plan over to it; opening the panel
    // is what does that. Switching the feature off with the panel open takes
    // the control away without taking replay with it, which is the one case
    // that leaves a plan in history with no way out (issue #256).
    this._replayController.syncToConfig();
    // Restore the floor this plan was last viewed on (issue #81). Only when
    // this instance has no floor of its own yet — a live floor switch always
    // wins — and only if that floor still exists.
    if (!this._activeFloorId) {
      const floors = getFloors(this._config);
      const remembered = lastViewedFloor.get(floorMemoryKey(floors));
      if (remembered && floors.some((f) => f.id === remembered)) {
        this._activeFloorId = remembered;
      }
    }
    this._viewKey = planViewKey(this._config);
    if (!this._viewRestored) {
      this._viewRestored = true;
      this._restorePlanView();
    }
    this._syncScreenMediaSubscriptions();
  }

  private _screenMediaQueries: Array<() => void> = [];

  private _syncScreenMediaSubscriptions(): void {
    for (const unsub of this._screenMediaQueries) unsub();
    this._screenMediaQueries = [];
    if (typeof window === "undefined" || !window.matchMedia || !this._config) return;
    const mqs = collectConditionMediaQueries(this._config);
    for (const query of mqs) {
      const mql = window.matchMedia(query);
      this._screenMediaQueries.push(subscribeOrientation(mql, () => this.requestUpdate()));
    }
  }

  private _displayConfig(): FloorplanCardConfig {
    const c = this._config!;
    const appearance = this._appearanceOverride ?? normalizeAppearance(c.appearance);
    return {
      ...c,
      ...(this._viewOverride ? { view: this._viewOverride } : {}),
      appearance,
      // Architectural outlines stay readable at night. Actual light pools and
      // device/room state colours remain live; only environmental effects pause.
      ...(appearance === "line-art" ? { sunlight: false, sunDimming: false, ambientDaylight: false, moonlight: false } : {}),
    };
  }

  private _resetView(): void {
    this._stopOrbitInertia();
    this._viewOverride = undefined;
    this._appearanceOverride = undefined;
    this._rotation.jump(0);
    this._zoomedAreaId = undefined;
    this._viewZoom = undefined;
    this._orbit = undefined;
    clearPlanView(this._viewKey);
  }

  /**
   * HA pushes a fresh `hass` on every state change anywhere in the instance —
   * for most updates nothing on this plan moved. Skip those renders entirely.
   */
  protected shouldUpdate(changed: PropertyValues): boolean {
    const discoveryChanged = this._syncSummaryDiscovery();
    // Anything but a pure hass tick (config change, floor switch, first render).
    if (!(changed.size === 1 && changed.has("hass"))) return true;
    const prev = changed.get("hass") as HomeAssistant | undefined;
    if (!prev || !this.hass || discoveryChanged) return true;
    if (hassRenderInputsChanged(prev, this.hass, this._renderEntities)) return true;
    // The floor image can follow light/dark mode (issue #366).
    if (hassDarkMode(prev) !== hassDarkMode(this.hass)) return true;
    // Entities that name a button but draw nothing. They have to invalidate a
    // render — a renamed entity, or one that did not exist at first paint,
    // otherwise leaves the label stuck at the name it first found — but they
    // stay out of `_watchedEntities` so `buildRenderHass` never asks a replay
    // for the history of something the plan does not show.
    for (const id of this._nameEntities) {
      if (prev.states[id] !== this.hass.states[id]) return true;
    }
    return false;
  }

  /**
   * Find the entities each summarised floor gets from its linked HA areas and
   * floor (issue #234), and watch them with the rest of the plan. Runs only
   * when the config or one of the HA registries has changed. Returns whether
   * the set of discovered entities changed.
   */
  private _syncSummaryDiscovery(): boolean {
    const c = this._config;
    const reg = this.hass as unknown as { entities?: unknown; devices?: unknown; areas?: unknown } | undefined;
    const personKey = hasLocationConditions(c) && this.hass?.states
      ? Object.keys(this.hass.states).filter((id) => id.startsWith("person.") || id.startsWith("zone.")).sort().join(",")
      : "";
    const inputs = [c, reg?.entities, reg?.devices, reg?.areas, personKey];
    const prev = this._summaryDiscoveryInputs;
    if (prev && inputs.every((v, i) => v === prev[i])) return false;
    this._summaryDiscoveryInputs = inputs;
    const perFloor = new Map<string, string[]>();
    const all = new Set<string>();
    if (c) {
      if (hasLocationConditions(c) && this.hass?.states) {
        for (const id of Object.keys(this.hass.states)) {
          if (id.startsWith("person.") || id.startsWith("zone.")) all.add(id);
        }
      }
      if (reg) {
        for (const f of getFloors(c)) {
          if (!floorSummaryShown(f, c.floorSummary)) continue;
          const ids = floorHaEntityIds(f, reg);
          if (!ids.length) continue;
          perFloor.set(f.id, ids);
          for (const id of ids) all.add(id);
        }
      }
    }
    const before = this._renderEntities;
    this._summaryHaEntities = perFloor;
    this._renderEntities = all.size ? new Set([...this._watchedEntities, ...all]) : this._watchedEntities;
    return before.size !== this._renderEntities.size || [...this._renderEntities].some((id) => !before.has(id));
  }

  /**
   * Carry the skin as an attribute on the host, where `skinPalettes` picks it
   * up (issue #155). It has to be the host and not the template, because the
   * point is to sit *above* the `<ha-card>` a card-mod rule targets — see
   * skins.ts. Only ever a `findSkin` match, so an unrecognised `skin:` puts no
   * attribute on the element at all.
   */
  protected willUpdate(changed: PropertyValues): void {
    // A later hass from the picker would drop the sample lamp's state.
    if (this._pickerPreview && changed.has("hass") && this.hass) this.hass = pickerPreviewHass(this.hass);
    // Viewer appearance and Reset view can pause or restore moonlight without
    // changing the saved config. Keep its redraw clock on the same display.
    if (changed.has("_appearanceOverride")) this._syncMoonClock();
    // A free view belongs to the room and floor it was made on (issue #446):
    // tapping another room, stepping the focus or changing floor frames afresh,
    // exactly as it did before there was a free view to carry over.
    if ((changed.has("_zoomedAreaId") || changed.has("_activeFloorId")) && !changed.has("_viewZoom"))
      this._viewZoom = undefined;
    if (!changed.has("_config")) return;
    const skin = skinAttribute(this._config?.skin);
    if (skin) this.setAttribute("data-skin", skin);
    else this.removeAttribute("data-skin");
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this._trackOverlayFades();
    this._watchPlanFit();
    this._syncAutoLabels();
    this._syncHeroLayer();
    this._syncWebglLayer();
    // WebGL reveals itself once its first frame is drawn; every other view is
    // ready once the browser has painted this update.
    if (this._loading && !this._webglOn) this._scheduleReveal();
    if (changed.has("hass") || changed.has("_activeFloorId")) {
      this._syncHistoryServiceContext();
    }
    // The dwell has to start somewhere, and a config can turn it on or off
    // under a live card. An interval already counting down is left alone, so
    // an unrelated state update cannot keep resetting it and stall the tour —
    // unless the config has changed the interval itself, which would otherwise
    // wait out the old dwell first.
    const ms = normalizeRoomFocus(this._config?.roomFocus)?.intervalMs ?? 0;
    if (!ms) this._stopFocusTimer();
    else if (!this._focusTimer || ms !== this._focusTimerMs) this._restartFocusTimer();
  }

  public getCardSize(): number {
    return cardSizeFor(this._config?.width, this._config?.height);
  }

  public static async getConfigElement() {
    await import("./editor");
    return document.createElement("home-plan-card-editor");
  }

  public static getStubConfig(): Partial<FloorplanCardConfig> {
    // Minimal on purpose: the editor migrates to the floors model on first
    // edit, and defaults (width/height/grid) backfill in setConfig.
    //
    // …except what a *new* plan is deliberately made with, which is
    // {@link newPlanConfig}'s to state: written into the config rather than
    // inferred from a missing key, so it reaches new plans and only new plans
    // (issue #192).
    return newPlanConfig();
  }

  /**
   * Sections-view sizing (grid rows ≈ 56px): room for the 5:3 default canvas.
   * An instance method — HA calls it on the card element (getConfigElement /
   * getStubConfig are the static ones, called before any instance exists).
   */
  public getGridOptions() {
    const rows = gridRowsFor(this._config?.width, this._config?.height);
    return { columns: 12, rows, min_columns: 6, min_rows: Math.min(rows, 4) };
  }

  /**
   * Place the `labelPosition: auto` labels (see label-placement.ts), when —
   * and only when — something they depend on has changed: the config, the
   * floor, rotation, room zoom, the label texts' lengths, or the card's size
   * (the ResizeObserver clears the key). A hass tick that leaves every auto
   * label the same length reads no layout at all. Measured here, after Lit
   * has written the DOM and before the browser paints, so a label that moves
   * is never seen on its old side; a change asks for exactly one more render.
   *
   * Under the 3D view an auto label stays `below`: the walls stand up there,
   * and the overlay's floor-plane anchors say nothing about where their faces
   * are drawn.
   */
  private _syncAutoLabels(): void {
    if (!this._autoLabelsMeasurable) {
      this._autoLayoutKey = undefined;
      return;
    }
    // No auto labels on screen: nothing to place, so no layout to read.
    if (this._autoLabelSig.length === 0) {
      this._autoLayoutKey = undefined;
      this._autoSides.clear();
      return;
    }
    const key = `${this._autoLayoutBase}|${this._autoLabelSig.join(",")}`;
    if (key === this._autoLayoutKey) return;
    const plan = this.renderRoot.querySelector<HTMLElement>(".plan");
    const overlay = plan?.querySelector<HTMLElement>(".items");
    if (!plan || !overlay || !this._config) return;
    if (!this._autoResize && typeof ResizeObserver !== "undefined") {
      this._autoResize = new ResizeObserver(() => {
        this._autoLayoutKey = undefined;
        this._syncAutoLabels();
      });
    }
    // Observed once per .plan element: observe() always delivers a first
    // notification, so re-observing the same element on every pass would
    // never settle. A re-render that replaces .plan is observed afresh.
    if (this._autoResize && plan !== this._autoResizeTarget) {
      this._autoResize.disconnect();
      this._autoResize.observe(plan);
      this._autoResizeTarget = plan;
    }
    const r = overlay.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return;
    this._autoLayoutKey = key;
    const c = this._displayConfig();
    const rot = resolvePlanRotation(c, this._portrait) + this._rotation.value;
    const active = this._activeFloor(c);
    // Walls in client pixels, through the same mapping every overlay anchor
    // uses — so rotation and the zoom transform (already in `r`) apply to them
    // exactly as they do to the badges.
    const toClient = (x: number, y: number) => {
      const { p, d } = this._display(x, y, c, rot);
      return { x: r.left + (p.x / d.w) * r.width, y: r.top + (p.y / d.h) * r.height, px: r.width / d.w };
    };
    const generated = active.areas.flatMap((a) => rectAreaSideWalls(a.id, a.points, a.sideWalls ?? {}));
    const walls = [...active.walls, ...generated].map((w) => {
      const a = toClient(w.x1, w.y1);
      const b = toClient(w.x2, w.y2);
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, half: (wallThickness(w.thickness) * a.px) / 2 };
    });
    const card = this.renderRoot.querySelector("ha-card");
    const bounds = card
      ? intersectBoxes(rectToBox(plan.getBoundingClientRect()), rectToBox(card.getBoundingClientRect()))
      : rectToBox(plan.getBoundingClientRect());
    const sides = measureLabelScene({
      items: [...overlay.querySelectorAll<HTMLElement>(":scope > .item")],
      autoKey: (el) => el.dataset.labelAuto,
      solid: (el) => el.querySelector(":scope > span > .badge, :scope > .stack .badge, :scope > .badge-space"),
      label: (el) => el.querySelector<HTMLElement>(":scope > .label"),
      centredBelow: (el) => !!el.querySelector(":scope > .badge-space"),
      current: this._autoSides,
      marks: [...overlay.querySelectorAll(":scope > .shutter-mark")],
      names: [...overlay.querySelectorAll(":scope > .area-label, :scope > .text")],
      openings: [...plan.querySelectorAll("svg .fp-opening:not(.fp-opening-skylight)")],
      walls,
      bounds,
      scalePlan: plan.classList.contains("scale-plan"),
    });
    let changed = false;
    for (const [k, side] of sides) {
      if (this._autoSides.get(k) !== side) changed = true;
    }
    // Forget the sides of labels no longer on the plan.
    for (const k of [...this._autoSides.keys()]) if (!sides.has(k)) this._autoSides.delete(k);
    if (!changed) return;
    for (const [k, side] of sides) this._autoSides.set(k, side);
    this.requestUpdate();
  }

  /**
   * The plan's width reads the stage's height as `100cqh`. Some engines report
   * 0 for it while the stage itself is laid out correctly: Chrome 129's WebView
   * does when the stage's height comes only from its aspect-ratio (issue #406),
   * and the plan collapses to nothing. Engines without the unit at all are the
   * stylesheet's `width: 100%` fallback (#339) and never get here.
   *
   * So the stage is watched, and once it has a size but the plan has none, the
   * card switches to the stage's measured height (`fit-measured`, `--fp-stage-h`
   * on the host, which nothing of ours re-renders). Every other browser keeps
   * the container query and only pays for the observer. Called on every
   * update, but reads layout only when the stage element is new.
   */
  private _watchPlanFit(): void {
    const stage = this.renderRoot.querySelector(".stage");
    if (stage === this._fitTarget || typeof ResizeObserver === "undefined") return;
    const fit = (el: Element, width: number, height: number) => {
      if (!this.hasAttribute("fit-measured")) {
        const plan = el.querySelector(":scope > .plan");
        if (!plan || !(width > 0 && height > 0) || plan.getBoundingClientRect().width > 0) return;
        this.setAttribute("fit-measured", "");
      }
      this.style.setProperty("--fp-stage-h", `${height}px`);
    };
    this._fitResize ??= new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      fit(entry.target, entry.contentRect.width, entry.contentRect.height);
    });
    if (this._fitTarget) this._fitResize.unobserve(this._fitTarget);
    this._fitTarget = stage ?? undefined;
    if (!stage) return;
    // Checked once now as well, so a new stage is right in its first frame
    // rather than after the observer's first report. The used size, unrounded
    // and untransformed, as the observer reports it.
    const size = getComputedStyle(stage);
    fit(stage, parseFloat(size.width), parseFloat(size.height));
    this._fitResize.observe(stage);
  }

  /**
   * Drop the measured-height fallback and forget the watched stage, so the
   * next `_watchPlanFit` decides afresh. Without this, a plan that read 0 wide
   * once for some other reason (mid-layout on a first render, say) would stay
   * on the fallback for the card's whole life.
   */
  private _resetPlanFit(): void {
    if (this._fitTarget) this._fitResize?.unobserve(this._fitTarget);
    this._fitTarget = undefined;
    this.removeAttribute("fit-measured");
    this.style.removeProperty("--fp-stage-h");
  }

  /** A zoom-to-room transition has landed: measure again at its final scale. */
  private readonly _onZoomSettled = (e: TransitionEvent): void => {
    if (e.target !== e.currentTarget) return;
    this._autoLayoutKey = undefined;
    this._syncAutoLabels();
  };

  private _isOn(item: FloorItem, renderHass: RenderHass | undefined): boolean {
    // Domain-aware: locks say "unlocked", vacuums "cleaning" — never "on".
    return entityIsActive(item.entity, renderHass?.states[item.entity]?.state);
  }

  /**
   * How far open an opening should be drawn (0..1), from its entity (or
   * default). A tilted sash (issue #409) is drawn shut in its frame, leaning.
   */
  private _openingAmount(o: Opening, renderHass: RenderHass | undefined): number {
    if (this._openingTilted(o, renderHass)) return 0;
    const state = o.entity ? renderHass?.states[o.entity] : undefined;
    return resolveOpeningAmount(o, state);
  }

  /** Whether a tilt-and-turn window is tilted rather than shut or swung (issue #409). */
  private _openingTilted(o: Opening, renderHass: RenderHass | undefined): boolean {
    return this._openingTilt(o, renderHass) > 0;
  }

  /** How far it is tilted, 0..1: an angle sensor leans it in proportion (issue #409). */
  private _openingTilt(o: Opening, renderHass: RenderHass | undefined): number {
    if (!o.tiltEntity && !o.entity) return 0;
    return resolveOpeningTilt(
      o,
      o.entity ? renderHass?.states[o.entity] : undefined,
      o.tiltEntity ? renderHass?.states[o.tiltEntity] : undefined,
    );
  }

  /**
   * The first leaf's travel as the light layers read it: what it is drawn at,
   * except that a tilted sash lets a little through (issue #409).
   */
  private _openingLightAmount(o: Opening, renderHass: RenderHass | undefined): number {
    const tilt = this._openingTilt(o, renderHass);
    return tilt > 0 ? TILT_CLEAR_FRACTION * tilt : this._openingAmount(o, renderHass);
  }

  /** Whether an opening wears its accent: drawn open, tilted, or a cover still in transit. */
  private _openingActive(o: Opening, renderHass: RenderHass | undefined): boolean {
    const state = o.entity ? renderHass?.states[o.entity] : undefined;
    return openingIsActive(o, state) || this._openingTilted(o, renderHass);
  }

  /**
   * The second leaf's own state for an opening with a sensor on each — a
   * two-panel slider (issue #145) or a hinged double (issue #159).
   * `undefined` — no second sensor, or a shape with only one leaf — leaves both
   * on the first entity, so nothing about a single-sensor opening changes.
   */
  private _openingSecond(o: Opening, renderHass: RenderHass | undefined): { amount: number; active: boolean } | undefined {
    if (!o.secondaryEntity || !openingHasTwoLeaves(o)) return undefined;
    const leaf = secondLeafOf(o);
    const state = renderHass?.states[o.secondaryEntity];
    return { amount: resolveOpeningAmount(leaf, state), active: openingIsActive(leaf, state) };
  }

  /**
   * The same for a hinged shutter's other panel (issue #159). Read from its
   * own key and its own resolvers — the shutter answers to `shutterInvert` and
   * is drawn from `shutterAmount` / `shutterActive`, not the sash's — and only
   * for a `swing` shutter, since a roll curtain has no second panel to drive.
   */
  private _shutterSecond(o: Opening, renderHass: RenderHass | undefined): { amount: number; active: boolean } | undefined {
    if (!o.shutterSecondaryEntity || shutterStyleOf(o) !== "swing") return undefined;
    const state = renderHass?.states[o.shutterSecondaryEntity];
    return {
      amount: shutterAmount(state, o.shutterInvert),
      active: shutterActive(state, o.shutterInvert),
    };
  }

  private _itemIcon(item: FloorItem, renderHass: RenderHass | undefined): string {
    return resolveItemIcon(
      item,
      renderHass?.states[item.entity],
      this.hass?.entities?.[item.entity]?.icon,
    );
  }

  /** The floor on show: the chosen one, the configured default, or the first. */
  private _activeFloor(c: FloorplanCardConfig): Floor {
    const floors = getFloors(c);
    return (
      floors.find((f) => f.id === this._activeFloorId) ??
      floors.find((f) => f.id === c.defaultFloor) ??
      floors[0]
    );
  }

  /**
   * Walk the zoom to the next room (issue #261). The plan-zoom transition
   * animates the move, so the view travels rather than cutting — and under the
   * isometric view it frames the room where it is drawn.
   */
  private _stepFocus(step: 1 | -1): void {
    const c = this._config;
    if (!c) return;
    const settings = normalizeRoomFocus(c.roomFocus);
    const order = focusOrder(this._activeFloor(c).areas, settings);
    if (!order.length) return;
    this._zoomedAreaId = stepFocus(order, this._zoomedAreaId, step);
    this._restartFocusTimer();
  }

  /**
   * Start the dwell again from now.
   *
   * Called on every step and on any use of the card, which is what keeps a
   * cycling plan from moving out from under someone mid-tap: the tour only
   * advances once the card has been left alone for a whole interval.
   */
  private _restartFocusTimer(): void {
    this._stopFocusTimer();
    const ms = normalizeRoomFocus(this._config?.roomFocus)?.intervalMs ?? 0;
    if (!ms || !this.isConnected) return;
    this._focusTimerMs = ms;
    this._focusTimer = setTimeout(() => {
      this._focusTimer = undefined;
      this._stepFocus(1);
    }, ms);
  }

  private _stopFocusTimer(): void {
    if (this._focusTimer) clearTimeout(this._focusTimer);
    this._focusTimer = undefined;
  }

  /** Arrow keys walk the rooms; Escape is the way back out to the whole plan. */
  private readonly _onPlanKey = (ev: KeyboardEvent): void => {
    if (this._onZoomKey(ev)) return;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") {
      ev.preventDefault();
      this._stepFocus(1);
    } else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") {
      ev.preventDefault();
      this._stepFocus(-1);
    } else if (ev.key === "Escape" && this._zoomedAreaId !== undefined) {
      ev.preventDefault();
      this._zoomedAreaId = undefined;
      this._restartFocusTimer();
    }
  };

  /**
   * The keys `zoomControls` adds (issue #446): Escape back to the whole plan,
   * whatever zoomed it, and +/− for the buttons. Returns whether it took the
   * key, so the room arrows above never see one twice.
   */
  private readonly _onZoomKey = (ev: KeyboardEvent): boolean => {
    if (this._webglOn) return this._onOrbitKey(ev);
    if (!this._config?.zoomControls && !this._navigates) return false;
    if (ev.key === "Escape" && (this._viewZoom || this._zoomedAreaId !== undefined || (this._navigates && this._rotation.value !== 0))) {
      ev.preventDefault();
      this._showWholePlan();
      // A turn is part of the view in the 3D view: Escape puts the house
      // back at the angle it is configured with, as it puts the zoom back.
      if (this._navigates && this._rotation.value !== 0) this._rotation.jump(0);
      this._scheduleRemember();
      this._restartFocusTimer();
      return true;
    }
    const dir = ev.key === "+" || ev.key === "=" ? 1 : ev.key === "-" ? -1 : 0;
    if (!dir || ev.ctrlKey || ev.metaKey || ev.altKey) return false;
    ev.preventDefault();
    this._zoomStep(dir);
    return true;
  };

  /** The zoom-out button and Escape: everything off, pan included. */
  private _showWholePlan(): void {
    this._viewZoom = undefined;
    this._zoomedAreaId = undefined;
    if (this._viewKey) this._scheduleRemember();
  }

  /** Commit a free view; a view that is back at the whole plan is the whole plan, room and all. */
  private _setViewZoom(v: AreaZoomTransform): void {
    if (isWholePlan(v)) this._showWholePlan();
    else {
      this._viewZoom = v;
      this._scheduleRemember();
    }
  }

  /**
   * Whether the view on screen is the standing one. The viewer's own 2D/3D
   * toggle counts, which is why the override comes first — the same order
   * `_displayConfig()` uses. Read directly rather than through the config: this
   * is asked once per pointer move, and this way it allocates nothing.
   */
  private get _viewIs3d(): boolean {
    const view: unknown = this._viewOverride ?? this._config?.view ?? this._config?.projection;
    return normalizeProjection(view) === "iso";
  }

  /**
   * True when this card navigates in 3D: `navigation3d` is on, and the view on
   * screen is not the flat one.
   *
   * The test is "not the flat view", not "the isometric SVG": nothing below
   * asks how the 3D is drawn. It moves the `translate(%) scale()` pair on
   * `.plan-zoom`, which is the box a `<canvas>` will live in, so another 3D
   * renderer and a free camera arrive without touching any of this.
   */
  private get _navigates3d(): boolean {
    return this._config?.navigation3d === true && this._viewIs3d;
  }

  /** The same navigation in the flat view, under `navigation2d`. */
  private get _navigates2d(): boolean {
    return this._config?.navigation2d === true && !this._viewIs3d;
  }

  /** Either view navigates: the gestures, the buttons and the scroll claim. */
  private get _navigates(): boolean {
    return this._navigates3d || this._navigates2d;
  }

  /**
   * The pan margin the view is clamped with: half a card under navigation, so
   * the picture moves from 1x and can stand off-centre like a 3D viewer, and
   * none under the old `zoomControls`, which still stops at the plan's edge.
   */
  private get _navMargin(): number {
    return this._navigates ? NAVIGATION_MARGIN_PCT : 0;
  }

  /** `heroes: true`, the 3D view on screen, and nothing has failed yet. */
  private get _heroOn(): boolean {
    if (this._config?.heroes !== true || this._heroUnavailable || this._webglOn) return false;
    const view: unknown = this._viewOverride ?? this._config.view ?? this._config.projection;
    return typeof view === "string" && view !== "2d" && view !== "plan";
  }

  /**
   * True when this browser can hand out a WebGL2 context. Probed with a
   * throw-away canvas, because asking the real one would claim it for the
   * failed attempt and the card could never try again in another card.
   */
  private _hasWebGL2(): boolean {
    try {
      return !!document.createElement("canvas").getContext("webgl2");
    } catch {
      return false;
    }
  }

  /**
   * Keep the hero layer in step with what is on screen (P1).
   *
   * The canvas is Lit's: it exists exactly while `_heroOn`, inside `.plan-zoom`,
   * so pan, zoom, the room framing and the viewer's turn all happen to it
   * through the CSS transform the card already maintains. Nothing here re-asks
   * for a frame that has not changed, which is why an idle dashboard costs no
   * GPU work at all.
   */
  private _syncHeroLayer(): void {
    const canvas = this.renderRoot.querySelector<HTMLCanvasElement>("canvas.hero-layer");
    if (!canvas) {
      this._dropHero();
      return;
    }
    const c = this._config;
    if (!c) return;
    // `.plan-zoom` is `position:absolute; inset:0`, and a CSS transform does not
    // change layout, so this is the plan box at 1× whatever the view is doing.
    const host = canvas.parentElement as HTMLElement | null;
    const pxW = host?.clientWidth ?? 0;
    const pxH = host?.clientHeight ?? 0;
    if (!(pxW > 0 && pxH > 0)) return; // not laid out yet; a later update asks again

    const active = this._activeFloor(c);
    const rot = this._rotation.value;
    const frame = this._frame(c, rot, active);
    const viewport: HeroViewport = { pxW, pxH, dpr: typeof window === "undefined" ? 1 : window.devicePixelRatio || 1 };
    const props = this._heroProps(c, active);
    const key = props.map((p) => `${p.model}|${p.x}|${p.y}|${p.w}|${p.h}|${p.angle ?? 0}|${p.color ?? ""}`).join(";");

    if (this._hero) {
      if (key !== this._heroKey) this._dropHero();
      else {
        const sig = `${rot}|${frame.w}|${frame.h}|${frame.wallHeight}|${pxW}|${pxH}|${viewport.dpr}`;
        if (sig !== this._heroSig) {
          this._heroSig = sig;
          this._hero.setFrame(frame, rot, viewport);
        }
        return;
      }
    }
    if (!props.length || this._heroMounting) return;
    void this._mountHero(canvas, frame, rot, { w: c.width, h: c.height }, viewport, props, key);
  }

  /** The placed pieces whose symbol asks for the layer, in the active floor. */
  private _heroProps(c: FloorplanCardConfig, active: Floor): HeroPropSpec[] {
    const catalog = symbolCatalog(c.symbols);
    const out: HeroPropSpec[] = [];
    for (const f of active.furniture) {
      const model = catalog[f.type]?.hero?.model;
      if (!model || !isFurnitureVisible(f, this.hass)) continue;
      out.push({
        id: f.id,
        model,
        x: f.x,
        y: f.y,
        w: f.w,
        h: f.h,
        angle: f.angle,
        // The same colour the SVG block would use, so the swap does not jump.
        color: furnitureColor(f, f.entity ? this.hass?.states[f.entity]?.state : undefined) ?? cssColor(f.color) ?? FURNITURE_COLOR,
      });
    }
    return out;
  }

  /** Load the chunk and build the layer. Every failure ends at the SVG. */
  private async _mountHero(
    canvas: HTMLCanvasElement,
    frame: HeroFrame,
    rot: number,
    plan: { w: number; h: number },
    viewport: HeroViewport,
    props: HeroPropSpec[],
    key: string
  ): Promise<void> {
    this._heroMounting = true;
    try {
      if (!this._hasWebGL2()) {
        // No WebGL2 here: drop the canvas now rather than asking for another
        // render from inside this one, and let the SVG be the whole picture.
        this._heroUnavailable = true;
        canvas.remove();
        return;
      }
      const mod = await this._loadHeroLayer();
      // The card can be reconfigured, moved to another floor or taken off the
      // page while the chunk downloads, so the node in hand may be stale.
      const live = this.renderRoot.querySelector<HTMLCanvasElement>("canvas.hero-layer");
      if (!live || live !== canvas || !this._heroOn) return;
      this._dropHero();
      this._hero = await mod.createHeroLayer(live, { frame, rot, plan, viewport, props, tone: FURNITURE_COLOR });
      this._heroKey = key;
      this._heroSig = `${rot}|${frame.w}|${frame.h}|${frame.wallHeight}|${viewport.pxW}|${viewport.pxH}|${viewport.dpr}`;
    } catch (err) {
      // No WebGL, no chunk, or a model the layer rejected. The SVG is already
      // drawing the piece, so nothing is missing from the picture; the message
      // is a debug aid, not a user-facing error.
      this._heroUnavailable = true;
      console.debug("[home-plan] hero layer unavailable:", err);
      // A dead canvas is invisible (alpha 0, no pointer events), but it is still
      // a GPU context; take it out now and let the next render agree.
      canvas.remove();
    } finally {
      this._heroMounting = false;
    }
  }

  /**
   * The chunk, by URL rather than by specifier: Vite has to leave this import
   * alone (three.js must not be inlined into the card) and the file sits next
   * to the bundle in `dist/`. Same shape as the editor's PDF reader, and the
   * reason `vite.hero.config.ts` builds it.
   */
  private _loadHeroLayer(): Promise<typeof import("./hero")> {
    // Built from `import.meta.url` rather than written as `new URL(...)`: the
    // bundler rewrites the literal form and looks for the file at build time,
    // which it is right to complain about — the chunk only exists in `dist/`.
    const url = `${import.meta.url.replace(/[^/]*$/, "")}home-plan-hero.js`;
    return import(/* @vite-ignore */ url) as Promise<typeof import("./hero")>;
  }

  /** Release the GPU side; the canvas is Lit's and goes with its template. */
  private _dropHero(): void {
    this._hero?.dispose();
    this._hero = undefined;
    this._heroKey = "";
    this._heroSig = "";
  }

  /**
   * Finish a drag: write where it reached and commit it as the view. A pan
   * eases to its last frame and becomes the free view; an orbit is already
   * the rotation the card draws from, so it only has to take the last angle.
   */
  private _commitDrag(p: PlanDrag): void {
    if (p.mode === "orbit") {
      if (p.angle !== undefined) this._rotation.jump(p.angle);
      this._scheduleRemember();
      return;
    }
    if (!p.view) return;
    const v = p.view;
    const wrap = p.plan.querySelector<HTMLElement>(":scope > .plan-zoom");
    if (wrap) wrap.style.transform = `translate(${v.txPercent}%, ${v.tyPercent}%) scale(${v.scale})`;
    this._setViewZoom(v);
  }

  /** "+" (1) or "−" (-1), about the centre of what is on screen. */
  private _zoomStep(dir: 1 | -1): void {
    if (this._webglOn) {
      this._orbitZoomStep(dir);
      return;
    }
    const next = stepZoom(this._shownZoom, dir, MAX_PLAN_ZOOM, this._navMargin);
    // Stepping down to 1x is the whole plan, pan included: under navigation a
    // 1x picture can stand off-centre, and the way back is the whole plan.
    if (dir < 0 && isWholePlan({ ...next, txPercent: 0, tyPercent: 0 })) {
      this._showWholePlan();
      return;
    }
    this._setViewZoom(next);
  }

  /**
   * A press on the zoomed plan (issue #446). Nothing is claimed yet: until the
   * pointer moves {@link pastPanThreshold} it is a tap, and every handler
   * underneath sees it exactly as it would on an unzoomed plan. No
   * preventDefault (the action handler's mousedown would never come) and no
   * pointer capture (Chromium would retarget the click to the plan).
   */
  private readonly _onPanDown = (ev: PointerEvent): void => {
    this._swallowClick = false;
    const nav3d = this._navigates3d;
    const nav = this._navigates;
    if (!this._config?.zoomControls && !nav) return;
    // A right press moves the picture in a view that navigates; anywhere else
    // it is the browser's menu, and a left press keeps meaning what it always
    // meant.
    const rightDrag = nav && ev.pointerType === "mouse" && ev.button === 2;
    if (ev.pointerType === "mouse" && ev.button !== 0 && !rightDrag) return;
    // No menu will open on this plan while it is navigable (see
    // `_onPlanContextMenu`), so the browser cannot steal the press for one.
    if (rightDrag) ev.preventDefault();

    // Touch, in a view that navigates (3D or 2D) or under `zoomControls`:
    // every finger is kept, because the second one is exactly what starts a
    // pinch. The first one turns the house in 3D and moves the picture in 2D,
    // and `touch-action` has already let the page keep the scroll or the
    // browser leave the two-finger zoom to the card.
    if ((nav || this._config?.zoomControls) && ev.pointerType === "touch") {
      const becamePair = this._pinchPts.add(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      // A third finger does not restart the pinch: the first two stay the pair.
      if (becamePair || this._pinchPts.size > 2) {
        this._startPinch(ev.currentTarget as HTMLElement);
        return;
      }
    }

    if (!ev.isPrimary) return;
    // `zoomControls` alone still needs a zoom to drag: at 1x it has nothing to
    // move. Navigation keeps the press, because its margin lets a 1x picture
    // move, and the press must stop being a tap on a device once it travels.
    if (!nav && isWholePlan(this._shownZoom)) return;
    // A press whose release landed outside the plan (on a corner button, past
    // the card) never ended; a new primary press replaces it.
    if (this._pan) this._endPan();
    const plan = ev.currentTarget as HTMLElement;
    const r = plan.getBoundingClientRect();
    this._pan = {
      id: ev.pointerId, x: ev.clientX, y: ev.clientY, from: this._shownZoom,
      w: r.width, h: r.height, plan, dragging: false,
      // In the 3D view a drag turns the house; the right button (mouse) and
      // two fingers (touch, through the pinch) move it instead. In 2D and
      // under `zoomControls` a drag has one meaning, moving the plan.
      mode: nav3d && !rightDrag ? "orbit" : "pan",
      fromRot: this._rotation.value,
    };
  };

  /**
   * Freeze the pinch: the view on screen now, the fingers, and the box the
   * percentages are taken against. Re-deriving from this fixed anchor every
   * move is what keeps a slow pinch and a fast one landing in the same place.
   *
   * The anchor is the view the *first* finger has already dragged to, when it
   * has one. Reading `_shownZoom` alone would throw that drag away and snap the
   * picture back the moment the second finger landed.
   */
  private _startPinch(plan: HTMLElement): void {
    const r = plan.getBoundingClientRect();
    const pair = this._pinchPts.pair;
    if (!pair || !(r.width > 0 && r.height > 0)) return;
    const a = { x: pair[0].x - r.left, y: pair[0].y - r.top };
    const b = { x: pair[1].x - r.left, y: pair[1].y - r.top };
    const drag = this._pan;
    // Keep the turn a first finger had already reached before the second one
    // landed: the pinch starts from the view on screen, not from before it.
    if (drag?.mode === "orbit" && drag.angle !== undefined) this._rotation.jump(drag.angle);
    const from = drag?.view ?? this._shownZoom;
    // The single-finger drag is over: this gesture is a pinch now.
    this._endPan();
    this._pinchAnchor = pinchAnchor(from, pairSample(a, b), r.width, r.height);
    this._panning = true;
    // Capture both fingers, so the pinch survives leaving the card and the
    // click it ends with never reaches a device.
    for (const id of this._pinchPts.ids) {
      try {
        plan.setPointerCapture(id);
      } catch {
        // A synthetic or already-released pointer: the pinch still works.
      }
    }
  }

  private readonly _onPanMove = (ev: PointerEvent): void => {
    // A pinch owns the gesture while it lasts: the fingers drive the view
    // through `pinchFromPoints`, not through the single-pointer drag below.
    if (this._pinchAnchor && this._pinchPts.has(ev.pointerId)) {
      if (!this._pinchPts.move(ev.pointerId, { x: ev.clientX, y: ev.clientY })) return;
      const pair = this._pinchPts.pair;
      if (!pair) return;
      const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return;
      const a = { x: pair[0].x - r.left, y: pair[0].y - r.top };
      const b = { x: pair[1].x - r.left, y: pair[1].y - r.top };
      this._writeNav(pinchFromPoints(this._pinchAnchor, a, b, MAX_PLAN_ZOOM, this._navMargin));
      return;
    }
    const p = this._pan;
    if (!p || ev.pointerId !== p.id) return;
    // A mouse with no button down has already been released somewhere this
    // plan did not hear about: that press is over, and hovering must not pan.
    if (ev.pointerType === "mouse" && ev.buttons === 0) {
      this._endPan();
      if (p.dragging) this._commitDrag(p);
      return;
    }
    const dx = ev.clientX - p.x;
    const dy = ev.clientY - p.y;
    if (!p.dragging) {
      if (!pastPanThreshold(dx, dy)) return;
      // Now it is a drag. Capture so it keeps going off the plan, and so the
      // click at the end lands on the plan rather than on a device.
      p.dragging = true;
      this._panning = true;
      try {
        p.plan.setPointerCapture(ev.pointerId);
      } catch {
        // A synthetic or already-released pointer: the drag still works.
      }
    }
    if (p.mode === "orbit") {
      p.angle = orbitAngle(p.fromRot, dx, p.w);
    } else {
      p.view = panBy(p.from, dx, dy, p.w, p.h, MAX_PLAN_ZOOM, this._navMargin);
    }
    // Written once a frame: a full card render per pointermove would not keep
    // up on a phone. Committed on release.
    this._panFrame ??= requestAnimationFrame(() => {
      this._panFrame = undefined;
      const cur = this._pan;
      if (!cur) return;
      if (cur.mode === "orbit") {
        if (cur.angle !== undefined) this._rotation.jump(cur.angle);
        return;
      }
      const v = cur.view;
      const wrap = cur.plan.querySelector<HTMLElement>(":scope > .plan-zoom");
      if (v && wrap) wrap.style.transform = `translate(${v.txPercent}%, ${v.tyPercent}%) scale(${v.scale})`;
    });
  };

  private readonly _onPanEnd = (ev: PointerEvent): void => {
    // A finger leaving a pinch: commit what the pinch reached, then let the
    // finger still down carry on as a plain drag from there. Without this the
    // plan would freeze until every finger lifted.
    if (this._pinchPts.has(ev.pointerId)) {
      const wasPinching = this._pinchAnchor !== undefined;
      this._pinchPts.remove(ev.pointerId);
      if (wasPinching) {
        const v = this._navView;
        const plan = ev.currentTarget as HTMLElement;
        this._clearPinch();
        if (v) {
          this._writeNavNow(v);
          this._setViewZoom(v);
        }
        if (ev.type === "pointerup") this._suppressClick();
        if (this._pinchPts.size === 1) {
          // One finger is still down: it carries on as a single-finger drag,
          // which in the 3D view turns the house from the angle the pinch
          // left it at — the same rule as a finger that never pinched — and
          // in 2D moves the picture from where the pinch left it.
          const id = this._pinchPts.ids[0];
          const at = this._pinchPts.point(id);
          const r = plan.getBoundingClientRect();
          if (at && r.width > 0 && r.height > 0) {
            this._pan = {
              id, x: at.x, y: at.y, from: v ?? this._shownZoom,
              w: r.width, h: r.height, plan, dragging: true,
              mode: this._navigates3d ? "orbit" : "pan", fromRot: this._rotation.value,
            };
            this._panning = true;
          }
        }
        return;
      }
      // Not a pinch: this finger was a plain drag, and ends below like any
      // other press — committing its turn and swallowing the click it makes.
    }
    const p = this._pan;
    if (!p || ev.pointerId !== p.id) return;
    this._endPan();
    if (!p.dragging) return;
    // The last frame may not have been written yet; write it now, so the
    // commit (which turns the transition back on) has nothing left to ease.
    this._commitDrag(p);
    if (ev.type === "pointerup") {
      // The click this press is about to produce is not a tap on anything.
      this._swallowClick = true;
      setTimeout(() => (this._swallowClick = false), 0);
    }
  };

  /**
   * Two fingers are down: a pinch (zoom about the fingers, pan with them).
   * Works from the whole plan too — the plan carries `touch-action: pan-x
   * pan-y` while zoomControls is on, so one finger still scrolls the page but
   * the browser leaves two-finger zoom to the card instead of zooming the page.
   */
  private _startPinch(plan: HTMLElement): void {
    // A one-finger drag may already have moved the plan: the wrapper shows its
    // view, but nothing is committed until the finger lifts. Commit it and
    // start the pinch from there, or the first pinch move would jump back by
    // the whole drag (and a pinch that never moves would leave the card's
    // state behind what is on screen).
    const dragged = this._pan?.dragging ? this._pan.view : undefined;
    if (this._pan) this._endPan();
    if (dragged) this._setViewZoom(dragged);
    const [[a, pa], [b, pb]] = [...this._touches.entries()];
    const r = plan.getBoundingClientRect();
    const d0 = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    if (!(r.width > 0 && r.height > 0) || !(d0 > 0)) return;
    this._pinch = {
      a, b, d0, from: dragged ?? this._shownZoom, plan, left: r.left, top: r.top, w: r.width, h: r.height,
      m0: { fx: ((pa.x + pb.x) / 2 - r.left) / r.width, fy: ((pa.y + pb.y) / 2 - r.top) / r.height },
    };
    this._panning = true;
    for (const id of [a, b]) {
      try {
        plan.setPointerCapture(id);
      } catch {
        // Already released: the pinch ends on its pointerup anyway.
      }
    }
  }

  private _movePinch(): void {
    const k = this._pinch;
    const pa = k && this._touches.get(k.a);
    const pb = k && this._touches.get(k.b);
    if (!k || !pa || !pb) return;
    k.view = pinchView(
      k.from,
      k.d0,
      Math.hypot(pb.x - pa.x, pb.y - pa.y),
      k.m0,
      { fx: ((pa.x + pb.x) / 2 - k.left) / k.w, fy: ((pa.y + pb.y) / 2 - k.top) / k.h }
    );
    // Same once-a-frame write as a drag; committed when a finger lifts.
    this._panFrame ??= requestAnimationFrame(() => {
      this._panFrame = undefined;
      const v = this._pinch?.view;
      const wrap = this._pinch?.plan.querySelector<HTMLElement>(":scope > .plan-zoom");
      if (v && wrap) wrap.style.transform = `translate(${v.txPercent}%, ${v.tyPercent}%) scale(${v.scale})`;
    });
  }

  private _endPinch(swallowClick: boolean): void {
    const k = this._pinch;
    this._pinch = undefined;
    if (this._panFrame !== undefined) cancelAnimationFrame(this._panFrame);
    this._panFrame = undefined;
    this._panning = false;
    if (k?.view) {
      const wrap = k.plan.querySelector<HTMLElement>(":scope > .plan-zoom");
      const v = k.view;
      if (wrap) wrap.style.transform = `translate(${v.txPercent}%, ${v.tyPercent}%) scale(${v.scale})`;
      this._setViewZoom(v);
    }
    if (swallowClick) {
      this._swallowClick = true;
      setTimeout(() => (this._swallowClick = false), 0);
    }
  }

  private _endPan(): void {
    if (this._panFrame !== undefined) cancelAnimationFrame(this._panFrame);
    this._panFrame = undefined;
    this._pan = undefined;
    this._panning = false;
  }

  /** The `translate(%) scale()` pair the wrapper carries, written straight to it. */
  private _writeNavNow(v: AreaZoomTransform): void {
    const wrap = this.renderRoot.querySelector<HTMLElement>(".plan-zoom");
    if (wrap) wrap.style.transform = `translate(${v.txPercent}%, ${v.tyPercent}%) scale(${v.scale})`;
  }

  /**
   * A pinch writes the wrapper once a frame, never through a card render: a
   * pointer move per render would not keep up on a phone. The last frame is
   * written again and committed on release, so nothing is left to ease.
   */
  private _writeNav(v: AreaZoomTransform): void {
    this._navView = v;
    this._navFrame ??= requestAnimationFrame(() => {
      this._navFrame = undefined;
      const next = this._navView;
      if (next) this._writeNavNow(next);
    });
  }

  /** Drop a pinch's frame and anchor without committing anything. */
  private _clearPinch(): void {
    if (this._navFrame !== undefined) cancelAnimationFrame(this._navFrame);
    this._navFrame = undefined;
    this._pinchAnchor = undefined;
    this._pinchPts.clear();
    this._navView = undefined;
    this._panning = false;
  }

  /** The click a gesture is about to produce presses nothing. */
  private _suppressClick(): void {
    this._swallowClick = true;
    setTimeout(() => (this._swallowClick = false), 0);
  }

  /** Safari's menu: there is none on a plan that navigates, and the press is a drag. */
  private readonly _onPlanContextMenu = (ev: Event): void => {
    if (this._navigates || this._webglOn) ev.preventDefault();
  };

  /** WebKit's own gesture events (Safari, macOS and iOS): a whole pinch in three events. */
  private readonly _onGestureStart = (ev: Event): void => {
    if (!this._navigates) return;
    ev.preventDefault();
    const plan = ev.currentTarget as HTMLElement;
    const r = plan.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return;
    const g = ev as unknown as GestureLike;
    this._endPan();
    this._pinchAnchor = gestureAnchor(
      this._shownZoom,
      { x: g.clientX - r.left, y: g.clientY - r.top },
      r.width,
      r.height
    );
    this._panning = true;
    this._gestureUntil = Date.now() + GESTURE_TAIL_MS;
  };

  private readonly _onGestureChange = (ev: Event): void => {
    const anchor = this._pinchAnchor;
    if (!this._navigates || !anchor) return;
    ev.preventDefault();
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const g = ev as unknown as GestureLike;
    const sample = gestureSample(g, r);
    if (!sample) return;
    this._gestureUntil = Date.now() + GESTURE_TAIL_MS;
    this._writeNav(pinchScaled(anchor, sample.factor, sample.x, sample.y, MAX_PLAN_ZOOM, this._navMargin));
  };

  private readonly _onGestureEnd = (ev: Event): void => {
    if (!this._pinchAnchor) return;
    ev.preventDefault();
    this._gestureUntil = Date.now() + GESTURE_TAIL_MS;
    const v = this._navView;
    this._clearPinch();
    if (!v) return;
    this._writeNavNow(v);
    this._setViewZoom(v);
    this._suppressClick();
  };

  /** Capture phase on the plan: runs before any device, room or opening sees the click. */
  private readonly _onPanClick = {
    handleEvent: (ev: Event): void => {
      if (!this._swallowClick) return;
      this._swallowClick = false;
      ev.stopPropagation();
      ev.preventDefault();
    },
    capture: true,
  };

  /** A drawn image would otherwise start the browser's own drag-and-drop instead of a pan. */
  private readonly _onPlanDragStart = (ev: DragEvent): void => {
    if (this._navigates || !isWholePlan(this._shownZoom)) ev.preventDefault();
  };

  /**
   * Ctrl+wheel zooms about the cursor (a trackpad pinch arrives the same way).
   * A plain wheel is left alone so the dashboard still scrolls — except in a
   * view that navigates (`navigation3d` or `navigation2d`), where it is the
   * zoom, and is handed back to the dashboard the moment it changes nothing.
   * Coalesced to one render a frame.
   */
  private readonly _onPlanWheel = (ev: WheelEvent): void => {
    const nav = this._navigates;
    if (!ev.ctrlKey && (!nav || !this._config)) return;
    if (!this._config?.zoomControls && !nav) return;
    // Safari 15+ may have already reported this pinch as a gesture event.
    if (nav && Date.now() < this._gestureUntil) return;
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const sample = wheelSample(ev, r, nav);
    if (!sample) return;
    const from = this._wheelView ?? this._shownZoom;
    const next = zoomAt(from, sample.factor, sample.x / r.width, sample.y / r.height, MAX_PLAN_ZOOM, this._navMargin);
    // A plain wheel at the limit has nothing to do, so it is left to the
    // dashboard: otherwise a full-width plan would trap the page scroll.
    if (!ev.ctrlKey && sameView(next, from)) return;
    ev.preventDefault();
    this._wheelView = next;
    this._panning = true;
    this._wheelFrame ??= requestAnimationFrame(() => {
      this._wheelFrame = undefined;
      const v = this._wheelView;
      this._wheelView = undefined;
      if (v) this._setViewZoom(v);
    });
    if (this._wheelIdle) clearTimeout(this._wheelIdle);
    this._wheelIdle = setTimeout(() => {
      this._wheelIdle = undefined;
      if (!this._pan) this._panning = false;
    }, 150);
  };

  /** Any use of the card defers the next automatic move. */
  private readonly _onCardActivity = (): void => {
    if (this._focusTimer) this._restartFocusTimer();
  };

  private _label(item: FloorItem, renderHass: RenderHass | undefined): string {
    return item.name ?? entityNameText(renderHass, item.entity) ?? item.entity ?? "";
  }

  /**
   * The overlay fade's bookkeeping (Floor.overlays), after each render: an
   * overlay that just went gets the time it went, and one render once its fade
   * is over drops it from the page.
   */
  private _trackOverlayFades(): void {
    const now = Date.now();
    let went = false;
    // Each frame is read once: a render that draws no overlays (another
    // floor, no image) leaves it empty instead of replaying the last one.
    const frame = this._overlayFrame;
    this._overlayFrame = [];
    for (const { key, shown } of frame) {
      if (shown) {
        this._overlayShown.add(key);
        this._overlayHiddenAt.delete(key);
      } else if (this._overlayShown.delete(key)) {
        this._overlayHiddenAt.set(key, now);
        went = true;
      }
    }
    if (!went) return;
    if (this._overlayFadeTimer) clearTimeout(this._overlayFadeTimer);
    this._overlayFadeTimer = setTimeout(() => {
      this._overlayFadeTimer = undefined;
      this.requestUpdate();
    }, OVERLAY_FADE_MS + 50);
  }

  public disconnectedCallback(): void {
    this._rememberView();
    if (typeof window !== "undefined") window.removeEventListener("pagehide", this._onPageHide);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", this._onVisibilityChange);
    if (this._rememberTimer !== undefined) clearTimeout(this._rememberTimer);
    this._rememberTimer = undefined;
    if (this._webglRedrawFrame !== undefined) cancelAnimationFrame(this._webglRedrawFrame);
    this._webglRedrawFrame = undefined;
    if (this._overlayFadeTimer) clearTimeout(this._overlayFadeTimer);
    this._overlayFadeTimer = undefined;
    this._replayController.stopReplayLoop();
    this._openingTween.stop();
    this._rotation.finish();
    this._unsubscribeMotion?.();
    this._unsubscribeMotion = undefined;
    this._stopFocusTimer();
    this._endPan();
    this._pinch = undefined;
    this._touches.clear();
    if (this._wheelFrame !== undefined) cancelAnimationFrame(this._wheelFrame);
    this._wheelFrame = undefined;
    this._wheelView = undefined;
    if (this._wheelIdle) clearTimeout(this._wheelIdle);
    this._wheelIdle = undefined;
    this._clearPinch();
    this._orbitGestureRadius = undefined;
    this._dropHero();
    this._dropWebgl();
    this._stopOrbitInertia();
    if (this._orbitFrame !== undefined) cancelAnimationFrame(this._orbitFrame);
    this._orbitFrame = undefined;
    if (this._revealFrame !== undefined) cancelAnimationFrame(this._revealFrame);
    this._revealFrame = undefined;
    this._revealToken++;
    // Orientation subscription for the per-screen rotations (issue #237).
    // Folded in here rather than declared as a second `disconnectedCallback`:
    // a class may only have one, and the later declaration would silently
    // replace this one — taking the replay loop's cleanup with it.
    this._unsubscribeOrientation?.();
    this._unsubscribeOrientation = undefined;
    for (const unsub of this._screenMediaQueries) unsub();
    this._screenMediaQueries = [];
    this._autoResize?.disconnect();
    this._autoResize = undefined;
    this._autoResizeTarget = undefined;
    this._resetPlanFit();
    this._fitResize?.disconnect();
    this._fitResize = undefined;
    // Not connected any more, so this stops it.
    this._syncMoonClock();
    this._syncTimeClock();
    super.disconnectedCallback();
  }

  /**
   * The moon's clock (issue #201). Nothing in Home Assistant changes when the
   * moon moves — it has no entity — so while moonlight is on the card redraws
   * itself every {@link MOON_TICK_MS}. `sun.sun` does step through the night,
   * but only every twenty minutes, which leaves the moon's light jumping five
   * degrees at a time.
   *
   * Only while connected, and only while moonlight is on: a plan without it
   * keeps drawing on state changes alone, as it always has.
   */
  private _moonClock?: ReturnType<typeof setInterval>;

  private _syncMoonClock(): void {
    const wanted = this.isConnected && !!this._config && moonlightOn(this._displayConfig());
    if (wanted && this._moonClock === undefined) {
      this._moonClock = setInterval(() => this.requestUpdate(), MOON_TICK_MS);
    } else if (!wanted && this._moonClock !== undefined) {
      clearInterval(this._moonClock);
      this._moonClock = undefined;
    }
  }

  /**
   * Periodic clock for live time condition transitions (Issue #310).
   * Automatically redraws the card when time conditions are present so pieces
   * appear or disappear at their scheduled times without waiting for entity updates.
   */
  private _timeConditionClock?: ReturnType<typeof setInterval>;

  private _syncTimeClock(): void {
    const wanted = this.isConnected && !!this._config && hasTimeConditions(this._config);
    if (wanted && this._timeConditionClock === undefined) {
      this._timeConditionClock = setInterval(() => this.requestUpdate(), TIME_CONDITION_TICK_MS);
    } else if (!wanted && this._timeConditionClock !== undefined) {
      clearInterval(this._timeConditionClock);
      this._timeConditionClock = undefined;
    }
  }

  private _handleItemAction(
    ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>,
    item: FloorItem
  ): void {
    if (!this.hass) return;
    executeAction(this, this.hass, item, actionForGesture(item, ev.detail.action));
  }

  /**
   * An entity's `supported_features` bitmask, or 0 when it isn't in `hass`.
   * An arrow property so it can be handed to the pure resolvers in `render.ts`
   * without a `.bind(this)` at every call site.
   */
  private _featuresOf = (id: string): number =>
    (this.hass?.states[id]?.attributes?.supported_features as number) ?? 0;

  /** What a gesture on this opening would do, if anything. */
  private _openingPress(o: Opening, gesture: "tap" | "hold" | "double_tap") {
    return openingActionForGesture(o, gesture, this._featuresOf);
  }

  /**
   * Pressing an opening (issue #74 follow-up). Which entity answers — the
   * window/door or its shutter — is {@link openingActionForGesture}'s call;
   * from here it is the same Lovelace dispatch every device uses.
   */
  private _onOpeningAction(
    ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>,
    o: Opening
  ): void {
    if (!this.hass) return;
    const press = this._openingPress(o, ev.detail.action);
    if (!press) return;
    executeAction(this, this.hass, { entity: press.entity }, press.config);
  }

  /**
   * The shutter badge (issue #74 follow-up): the shutter entity's own icon,
   * beside an opening that binds both a window/door and a shutter.
   *
   * HTML rather than SVG, like the device badges: it holds a real `ha-icon`.
   * And like them it follows `overlayScale` (#148) — fixed pixels by default,
   * so it stays legible whatever canvas units the author chose, or canvas
   * units under `plan`, so it shrinks with the drawing instead of towering
   * over a scaled-down one. Both offsets follow the same choice, or the badge
   * would drift off the opening at one scale and sit on it at another.
   *
   * The glyph carries the open/closed reading on its own — HA's shutter icons
   * come in pairs — and the accent says the same thing again in colour.
   *
   * Tapping it opens the shutter, whatever the opening's own tap does. That is
   * the point of drawing it: the entity the opening symbol does not lead with
   * gets a control of its own, instead of living behind a press-and-hold
   * nobody can see.
   */
  /**
   * The frame the plan is displayed in: rotated (issue #33), then projected
   * (issue #261). The SVG's transforms, every overlay anchor and the zoom's
   * framing all come from this one description, so the layers cannot drift
   * apart.
   */
  private _frame(c: FloorplanCardConfig, rot: number, activeFloor?: Floor, renderHass?: RenderHass): DisplayFrame {
    const active = activeFloor ?? this._activeFloor(c);
    const width = cssNumber(c.width, DEFAULT_WIDTH);
    const height = cssNumber(c.height, DEFAULT_HEIGHT);
    const d = rotatedCanvasSize(width, height, rot);
    const baseWallHeight = normalizeWallHeight(c.wallHeight);
    const allWalls = getFloors(c).flatMap((f) => f.walls);
    let wallHeight = wallHeadroom(baseWallHeight, allWalls);
    let lowerDepth = 0;
    if (active?.isOutdoor) {
      const floors = getFloors(c);
      const indoorFloors = floors.filter((f) => !f.isOutdoor);
      const hassSource = renderHass ?? this.hass;
      const baseLevel = resolveFloorLevel(active, floors, hassSource);
      const levels = indoorFloors.map((f) => resolveFloorLevel(f, floors, hassSource));
      const maxLevel = levels.length ? Math.max(...levels) : baseLevel;
      const minLevel = levels.length ? Math.min(...levels) : baseLevel;
      const upperLevels = Math.max(0, maxLevel - baseLevel);
      const lowerLevels = Math.max(0, baseLevel - minLevel);
      const outdoorBaseHeight = baseWallHeight * OUTDOOR_WALL_HEIGHT_MULTIPLIER * (upperLevels + 1);
      wallHeight = wallHeadroom(outdoorBaseHeight, allWalls);
      lowerDepth = baseWallHeight * OUTDOOR_WALL_HEIGHT_MULTIPLIER * lowerLevels;
    } else if (active && c.overview === true) {
      // Floors overview: the headroom is the whole stack, roof tops included.
      // Without it the upper storeys and the roof would be cut off by the top
      // of the canvas. Harmless in 2D, where the frame is the plan's own size.
      const stack = overviewStack(getFloors(c), renderHass ?? this.hass, baseWallHeight);
      wallHeight = wallHeadroom(stack.height, allWalls);
    }
    if (c.furniture3d === true && c.furnitureSeparateSection === true) {
      const catalog = symbolCatalog(c.symbols);
      for (const f of active?.furniture ?? []) {
        const model = catalog[f.type]?.model3d;
        if (model) wallHeight = Math.max(wallHeight, Math.min(furnitureModelBounds(f, model, catalog[f.type]?.elevation).top, furnitureSectionHeight(c)));
      }
    }
    return {
      w: d.w,
      h: d.h,
      // A circle enclosing the unrotated rectangle has the same projected
      // bounds at every angle. Reserve it before the first turn, not mid-flight.
      // A circle enclosing the unrotated rectangle has the same projected
      // bounds at every angle. Reserve it before the first turn, not mid-flight:
      // the view controls can turn the plan, and `navigation3d` turns it by
      // drag, so both need the frame to stay the same size all the way round.
      orbitSpan: c.showViewControls || c.navigation3d === true ? Math.SQRT2 * Math.hypot(width, height) : undefined,
      projection: normalizeProjection(c.view ?? c.projection),
      wallHeight,
      lowerDepth,
      padding: 2 + Math.max(WALL_THICKNESS, ...allWalls.map((w) => wallThickness(w.thickness))),
    };
  }

  /**
   * A plan point on the displayed canvas, with that canvas's size — what an
   * overlay anchor's left/top percentages are taken against.
   */
  private _display(
    x: number,
    y: number,
    c: FloorplanCardConfig,
    rot: number,
    z = 0
  ): { p: { x: number; y: number }; d: { w: number; h: number } } {
    // WebGL 3D: the overlay follows the orbit camera, not the isometric
    // projection. The fractions are the same shape the percentages below
    // expect, so every badge, label, text and panel moves with the house.
    if (this._webglOn) {
      const p = orbitProject(this._orbitFor(c), x, y, z + this._overviewLift(c), this._orbitAspect(c));
      return p
        ? { p: { x: p.x, y: p.y }, d: { w: 1, h: 1 } }
        : { p: { x: -1e4, y: -1e4 }, d: { w: 1, h: 1 } };
    }
    const f = this._frame(c, rot);
    const r = rotatePlanPoint(x, y, c.width, c.height, rot);
    // In the floors overview every overlay mark belongs to the active floor,
    // which stands at its own height in the stack. Adding the lift here, once,
    // is what keeps badges, room names, text, panels, opening marks and their
    // leader lines on the same storey instead of at the bottom of the stack.
    return { p: projectPlanPoint(r.x, r.y, f, z + this._overviewLift(c)), d: projectedCanvasSize(f) };
  }

  /**
   * How high the active floor's own floor plane stands in the floors overview
   * (`overview`), in canvas units — 0 whenever the overview is off, the view
   * is flat, or the active floor is a courtyard (which already stacks the
   * building by itself).
   */
  private _overviewLift(c: FloorplanCardConfig): number {
    if (c.overview !== true) return 0;
    if (normalizeProjection(c.view ?? c.projection) !== "iso") return 0;
    const active = this._activeFloor(c);
    if (!active || active.isOutdoor) return 0;
    return overviewLevelOffset(
      getFloors(c),
      active,
      this.hass,
      normalizeWallHeight(c.wallHeight)
    );
  }

  /** A screen-space direction out of the rotated frame, turned by the projection as well. */
  private _displayDirection(
    n: { x: number; y: number },
    c: FloorplanCardConfig,
    rot: number
  ): { x: number; y: number } {
    if (this._webglOn)
      return orbitDirection(this._orbitFor(c), c.width / 2, c.height / 2, 0, n.x, n.y, this._orbitAspect(c));
    return projectPlanDirection(n.x, n.y, this._frame(c, rot));
  }

  /** `renderer: "webgl"`, the 3D view on screen, WebGL2 present, and not line art. */
  private get _webglOn(): boolean {
    if (this._config?.renderer !== "webgl" || this._webglUnavailable) return false;
    if (!this._viewIs3d) return false;
    return normalizeAppearance(this._displayConfig().appearance) !== "line-art";
  }

  /** The box aspect the WebGL view is drawn in; the canvas ratio until measured. */
  private _orbitAspect(c: FloorplanCardConfig): number {
    if (this._webglAspect && this._webglAspect > 0) return this._webglAspect;
    return c.width > 0 && c.height > 0 ? c.width / c.height : 1;
  }

  /** The fitted camera for this plan in the box it is actually drawn in. */
  private _orbitFitFor(c: FloorplanCardConfig): OrbitState {
    return orbitFit(c.width, c.height, normalizeWallHeight(c.wallHeight), this._orbitAspect(c));
  }

  /** The orbit camera, fitted to this plan the first time it is asked for. */
  private _orbitFor(c: FloorplanCardConfig): OrbitState {
    this._orbit ??= this._orbitFitFor(c);
    return this._orbit;
  }

  /**
   * The scene the WebGL layer draws: room slabs, walls with their doors and
   * windows cut in, opening panels and furniture, from the same floor the SVG
   * draws. Roofs are still not in it — see `docs/webgl-3d.md` for what the
   * view does and does not show.
   *
   * Every colour is resolved through a live computed style before it reaches
   * three.js: the skin and theme tokens are CSS `var()` chains, which
   * `THREE.Color` cannot parse (it kept the previous prism's colour, turning
   * every wall and object into the last room's tone).
   */
  private _webglSceneFor(c: FloorplanCardConfig, active: Floor, renderHass: RenderHass | undefined): WebglScene {
    const prisms: WebglPrism[] = [];
    const wallHeight = normalizeWallHeight(c.wallHeight);
    const wallOpacity = normalizeWallOpacity(c.wallOpacity);
    const paneOpacity = 0.35;
    const GLASS = "#8ec5ff";
    const probe = typeof document !== "undefined" ? document.createElement("span") : undefined;
    if (probe) {
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = `position:absolute;visibility:hidden;width:0;height:0;pointer-events:none;${paletteStyle(c.palette)}`;
      (this.renderRoot ?? this).append(probe);
    }
    const seen = new Map<string, string>();
    const resolve = (value: string, fallback: string): string => {
      const hit = seen.get(value);
      if (hit) return hit;
      let out = fallback;
      if (probe && typeof getComputedStyle === "function") {
        probe.style.color = fallback;
        probe.style.color = value;
        const got = getComputedStyle(probe).color;
        if (got && !got.includes("var(")) out = got;
      }
      // Chromium can return `color(srgb r g b)` for colour functions such as
      // color-mix(); three.js only understands rgb()/hex.
      const srgb = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*[\d.]+)?\)$/i.exec(out);
      if (srgb) {
        const ch = (v: string) => Math.round(Math.max(0, Math.min(1, Number(v))) * 255);
        out = `rgb(${ch(srgb[1]!)}, ${ch(srgb[2]!)}, ${ch(srgb[3]!)})`;
      }
      seen.set(value, out);
      return out;
    };
    try {
      for (const a of active.areas ?? []) {
        if (!a.points || a.points.length < 3) continue;
        const raw = areaColor(a, a.entity ? renderHass?.states[a.entity]?.state : undefined) ??
          cssColorOr(a.color, "#e9e9e9");
        const opacity = Math.min(1, Math.max(0, cssNumber(a.opacity, 1)));
        prisms.push({
          corners: a.points.map((p) => [p.x, p.y] as [number, number]), z0: -2, z1: 0,
          color: resolve(raw, "#e9e9e9"),
          ...(opacity < 1 ? { opacity } : {}),
        });
      }
      const wallColor = resolve(SKIN_WALL, "#212121");
      const mappedWalls = active.walls.filter((w) => !w.divider).map((w) => ({
        id: w.id,
        kind: w.kind,
        height: w.height,
        x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2,
        thickness: wallThickness(w.thickness) * (isRailing(w) ? RAILING_WEIGHT : 1),
      }));
      const mappedOpenings = active.openings.map((o) => ({
        x: o.x, y: o.y, length: o.length, angle: o.angle, type: o.type, sill: o.sill,
      }));
      const wallPieces = wallSolids(mappedWalls, mappedOpenings, wallHeight, true, active.isOutdoor === true);
      for (const s of wallPieces) {
        if (!(s.z1 > s.z0) || s.base.length < 2) continue;
        if (s.kind === "glass") {
          const [a, b] = s.base;
          prisms.push(segmentPrism(a!.x, a!.y, b!.x, b!.y, 2, s.z0, s.z1, GLASS, true, paneOpacity));
        } else {
          prisms.push({
            corners: s.base.map((p) => [p.x, p.y] as [number, number]),
            z0: s.z0, z1: s.z1, color: wallColor,
            ...(wallOpacity < 1 ? { opacity: wallOpacity } : {}),
          });
        }
      }
      const identity = (x: number, y: number) => ({ x, y });
      for (const o of active.openings) {
        const h = openingWallHeight(o, active.walls, wallHeight);
        const solids = openingSolids(o, this._travelling(o, this._openingStyle(o, renderHass)), identity, h);
        for (const s of solids) {
          if (s.kind === "opening-hit" || !(s.z1 > s.z0) || s.base.length < 2) continue;
          const glazed = !!s.glazed;
          const color = glazed ? GLASS : resolve(s.color ?? SKIN_WALL, "#212121");
          const opacity = glazed ? paneOpacity : wallOpacity;
          if (s.base.length >= 3) {
            prisms.push({
              corners: s.base.map((p) => [p.x, p.y] as [number, number]),
              z0: s.z0, z1: s.z1, color,
              ...(glazed ? { glass: true } : {}),
              ...(opacity < 1 ? { opacity } : {}),
            });
          } else {
            const [a, b] = s.base;
            prisms.push(segmentPrism(a!.x, a!.y, b!.x, b!.y, s.kind === "leaf" ? 2 : 1.5, s.z0, s.z1, color, glazed, opacity < 1 ? opacity : undefined));
          }
        }
      }
      const catalog = symbolCatalog(c.symbols);
      for (const f of active.furniture) {
        if (!isFurnitureVisible(f, this.hass)) continue;
        const raw = furnitureColor(f, f.entity ? renderHass?.states[f.entity]?.state : undefined) ??
          cssColorOr(f.color, FURNITURE_COLOR);
        const tone = resolve(raw, "#9e9e9e");
        const model = catalog[f.type]?.model3d;
        if (!model) {
          prisms.push(boxPrism(f.x, f.y, f.w, f.h, f.angle ?? 0, 0, Math.max(4, Math.min(f.w, f.h) * 0.4), tone));
          continue;
        }
        const bounds = furnitureModelBounds(f, model, catalog[f.type]?.elevation);
        const s = Math.min(f.w / model.size.width, f.h / model.size.depth) || 1;
        const rad = ((f.angle ?? 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const ox = f.x - (model.size.width * s) / 2;
        const oy = f.y - (model.size.depth * s) / 2;
        for (const part of model.parts) {
          const corners = part.base.map(([px, py]) => {
            const lx = ox + px * s - f.x;
            const ly = oy + py * s - f.y;
            return [f.x + lx * cos - ly * sin, f.y + lx * sin + ly * cos] as [number, number];
          });
          prisms.push({
            corners,
            z0: bounds.bottom + part.z0 * s,
            z1: bounds.bottom + part.z1 * s,
            color: part.glass ? GLASS : tone,
            ...(part.glass ? { glass: true, opacity: GLASS_OPACITY } : {}),
          });
        }
      }
      const bg = resolve(cssColorOr(c.background, SKIN_PAPER), "#ffffff");
      const image = floorImage(active, hassDarkMode(this.hass));
      const imageOpacity = Math.min(1, Math.max(0, cssNumber(active.imageOpacity, 1)));
      const sunLevel = c.sunDimming
        ? sunBrightness(
            renderHass?.states["sun.sun"]?.attributes?.elevation,
            cssNumber(c.sunBrightnessMin, DEFAULT_SUN_MIN),
            cssNumber(c.sunBrightnessMax, DEFAULT_SUN_MAX)
          )
        : 1;
      return {
        prisms,
        background: bg,
        ...(sunLevel < 1 ? { brightness: sunLevel } : {}),
        ...(image && imageOpacity > 0
          ? {
              floorImage: {
                href: image.href,
                width: c.width,
                height: c.height,
                fit: active.imageFit ?? "stretch",
                opacity: imageOpacity,
                ...(image.filter ? { invert: true } : {}),
              },
            }
          : {}),
      };
    } finally {
      probe?.remove();
    }
  }

  /** Wait for two frames after the update so the first visible paint is complete. */
  private _scheduleReveal(): void {
    const token = ++this._revealToken;
    if (this._revealFrame !== undefined) cancelAnimationFrame(this._revealFrame);
    this._revealFrame = requestAnimationFrame(() => {
      if (token !== this._revealToken) return;
      this._revealFrame = requestAnimationFrame(() => {
        if (token !== this._revealToken) return;
        this._revealFrame = undefined;
        this._loading = false;
        this.requestUpdate();
        this._scheduleWebglRedraw();
      });
    });
  }

  /** Force one fresh WebGL frame after the plan becomes visible again. */
  private _scheduleWebglRedraw(): void {
    if (this._webglRedrawFrame !== undefined) cancelAnimationFrame(this._webglRedrawFrame);
    this._webglRedrawFrame = requestAnimationFrame(() => {
      this._webglRedrawFrame = undefined;
      this._redrawWebgl();
    });
  }

  private _redrawWebgl(): void {
    if (!this._webglOn || !this._webgl) return;
    const canvas = this.renderRoot.querySelector<HTMLCanvasElement>("canvas.webgl-3d");
    const host = canvas?.parentElement as HTMLElement | null;
    if (!canvas || !host) return;
    const pxW = host.clientWidth;
    const pxH = host.clientHeight;
    if (!(pxW > 0 && pxH > 0)) return;
    const c = this._displayConfig();
    this._adaptWebglAspect(c, pxW / pxH);
    const viewport = { pxW, pxH, dpr: typeof window === "undefined" ? 1 : window.devicePixelRatio || 1 };
    this._webgl.setCamera(this._orbitFor(c), viewport);
  }

  /** Put the remembered camera, turn and zoom back on a freshly configured card. */
  private _restorePlanView(): void {
    const c = this._config;
    if (!c || !this._viewKey) return;
    const mem = readPlanView(this._viewKey);
    if (mem.rotation !== undefined && (c.showViewControls || c.navigation3d === true)) {
      this._rotation.jump(mem.rotation);
    }
    if (mem.zoom && (c.zoomControls || c.navigation3d === true || c.navigation2d === true)) {
      const zoomed = clampView(mem.zoom, MAX_PLAN_ZOOM, this._navMargin);
      this._viewZoom = isWholePlan(zoomed) ? undefined : zoomed;
    }
    if (mem.orbit && c.renderer === "webgl") {
      const orbit = unpackOrbit(mem.orbit, this._orbitFitFor(c).radius);
      if (orbit) this._orbit = orbit;
    }
  }

  /** Remember the viewer position after a short pause, so a drag does not write per frame. */
  private _scheduleRemember(): void {
    if (this._rememberTimer !== undefined) clearTimeout(this._rememberTimer);
    this._rememberTimer = setTimeout(() => {
      this._rememberTimer = undefined;
      this._rememberView();
    }, 120);
  }

  private _rememberView(): void {
    if (this._rememberTimer !== undefined) {
      clearTimeout(this._rememberTimer);
      this._rememberTimer = undefined;
    }
    const c = this._config;
    if (!c || !this._viewKey) return;
    const mem: PlanViewMemory = {};
    if (this._orbit && c.renderer === "webgl") {
      const fit = this._orbitFitFor(c);
      if (fit.radius > 0) mem.orbit = packOrbit(this._orbit, fit.radius);
    }
    const rot = this._rotation.running ? this._rotation.target : this._rotation.value;
    if (Number.isFinite(rot) && Math.abs(rot) > 0.01) mem.rotation = rot;
    if (this._viewZoom) mem.zoom = this._viewZoom;
    writePlanView(this._viewKey, mem);
  }

  private readonly _onPageHide = (): void => this._rememberView();

  private readonly _onVisibilityChange = (): void => {
    if (document.visibilityState === "hidden") {
      this._rememberView();
      return;
    }
    if (this._webglOn && !this._webgl) this._syncWebglLayer();
    if (this._webglOn) this._scheduleWebglRedraw();
    if (this._loading && (!this._webglOn || this._webgl)) this._scheduleReveal();
  };

  /** Keep the WebGL layer in step with the camera and the scene of this render. */
  private _syncWebglLayer(): void {
    const canvas = this.renderRoot.querySelector<HTMLCanvasElement>("canvas.webgl-3d");
    if (!canvas || !this._webglOn || !this._webglScene) {
      this._dropWebgl();
      return;
    }
    const host = canvas.parentElement as HTMLElement | null;
    // Watch the box even while it has no size: a card mounted inside a hidden
    // dashboard view must start drawing when the view appears, not wait for
    // the first touch to force a new render.
    if (host) this._watchWebglBox(host);
    const pxW = host?.clientWidth ?? 0;
    const pxH = host?.clientHeight ?? 0;
    if (!(pxW > 0 && pxH > 0)) return;
    const c = this._displayConfig();
    this._adaptWebglAspect(c, pxW / pxH);
    const viewport = { pxW, pxH, dpr: typeof window === "undefined" ? 1 : window.devicePixelRatio || 1 };
    const orbit = this._orbitFor(c);
    if (this._webgl) {
      // Only a scene this render actually rebuilt is worth comparing: an orbit
      // frame hands back the same object, and rebuilding the geometry for it
      // would cost more than the draw.
      if (this._webglScene !== this._webglSceneRef) {
        this._webglSceneRef = this._webglScene;
        const sig = this._webglSceneKey(this._webglScene);
        if (sig !== this._webglSig) {
          this._webglSig = sig;
          this._webgl.setScene(this._webglScene);
        }
      }
      this._webgl.setCamera(orbit, viewport);
      return;
    }
    if (this._webglMounting) return;
    this._webglMounting = true;
    void this._mountWebgl(canvas, this._webglScene, orbit, viewport);
  }

  /**
   * WebGL fills the box it is given, whose aspect changes with the card (and
   * with the phone's orientation). The fitted camera and the overlay
   * projection both depend on it, so a change scales the current zoom to the
   * new fit and re-renders once for the overlay.
   */
  private _adaptWebglAspect(c: FloorplanCardConfig, aspect: number): boolean {
    if (!(aspect > 0)) return false;
    const old = this._webglAspect;
    if (old !== undefined && Math.abs(aspect - old) < 1e-3) return false;
    const wall = normalizeWallHeight(c.wallHeight);
    const before = old ?? this._orbitAspect(c);
    const prev = orbitFit(c.width, c.height, wall, before);
    const next = orbitFit(c.width, c.height, wall, aspect);
    this._webglAspect = aspect;
    if (this._orbit && prev.radius > 0 && next.radius > 0) {
      this._orbit = { ...this._orbit, radius: this._orbit.radius * (next.radius / prev.radius) };
    }
    const changed = Math.abs(aspect - before) >= 1e-3;
    if (changed) {
      this._orbitOnly = true;
      queueMicrotask(() => this.requestUpdate());
    }
    return changed;
  }

  /** Watch the WebGL box so a resize keeps the camera and the overlay in step. */
  private _watchWebglBox(host: HTMLElement): void {
    if (typeof ResizeObserver === "undefined" || host === this._webglBox) return;
    this._webglResize ??= new ResizeObserver(() => this._onWebglBoxResize());
    this._webglResize.disconnect();
    this._webglBox = host;
    this._webglResize.observe(host);
  }

  private _onWebglBoxResize(): void {
    const canvas = this.renderRoot.querySelector<HTMLCanvasElement>("canvas.webgl-3d");
    const host = canvas?.parentElement as HTMLElement | null | undefined;
    if (!canvas || !host || !this._webglOn || !this._webglScene) return;
    const pxW = host.clientWidth;
    const pxH = host.clientHeight;
    if (!(pxW > 0 && pxH > 0)) return;
    // The box gained a size before the layer existed: mount it now.
    if (!this._webgl) {
      this._syncWebglLayer();
      return;
    }
    const c = this._displayConfig();
    if (!this._adaptWebglAspect(c, pxW / pxH)) {
      const viewport = { pxW, pxH, dpr: typeof window === "undefined" ? 1 : window.devicePixelRatio || 1 };
      this._webgl?.setCamera(this._orbitFor(c), viewport);
    }
  }

  /** Everything in a scene that changes pixels, so an identical rebuild is skipped. */
  private _webglSceneKey(scene: WebglScene): string {
    const img = scene.floorImage;
    const prisms = scene.prisms.map((p) =>
      `${p.corners.map((c) => `${c[0]},${c[1]}`).join(" ")}|${p.z0}|${p.z1}|${p.color}|${p.opacity ?? ""}|${p.glass ? 1 : 0}`
    ).join(";");
    const image = img
      ? `${img.href}|${img.width}x${img.height}|${img.fit ?? ""}|${img.opacity ?? 1}|${img.invert ? 1 : 0}`
      : "";
    return `${scene.background}|${scene.brightness ?? 1}|${image}|${prisms}`;
  }

  /** Load the chunk and build the layer. A failure falls back to the SVG view. */
  private async _mountWebgl(
    canvas: HTMLCanvasElement,
    scene: WebglScene,
    orbit: OrbitState,
    viewport: { pxW: number; pxH: number; dpr: number }
  ): Promise<void> {
    try {
      if (!this._hasWebGL2()) {
        this._webglUnavailable = true;
        canvas.remove();
        this.requestUpdate();
        return;
      }
      const mod = await this._loadWebglLayer();
      const live = this.renderRoot.querySelector<HTMLCanvasElement>("canvas.webgl-3d");
      if (!live || !this._webglOn) return;
      // A re-render replaced the canvas while the chunk was loading: render
      // again so the layer mounts on the canvas now in the DOM.
      if (live !== canvas) {
        this.requestUpdate();
        return;
      }
      this._webgl = mod.createWebglLayer(live, { scene, orbit, viewport });
      this._webglSceneRef = scene;
      this._webglSig = this._webglSceneKey(scene);
      this._scheduleReveal();
    } catch (err) {
      // No chunk, no context, or a scene the layer rejected: the SVG view is
      // already drawn underneath, so nothing is missing from the picture.
      this._webglUnavailable = true;
      console.debug("[home-plan] WebGL 3D unavailable:", err);
      canvas.remove();
      this.requestUpdate();
    } finally {
      this._webglMounting = false;
    }
  }

  /** The chunk, by URL rather than by specifier: three.js must not be inlined. */
  private _loadWebglLayer(): Promise<typeof import("./webgl3d")> {
    const url = `${import.meta.url.replace(/[^/]*$/, "")}home-plan-webgl.js`;
    return import(/* @vite-ignore */ url) as Promise<typeof import("./webgl3d")>;
  }

  /** Release the GPU side; the canvas is Lit's and goes with its template. */
  private _dropWebgl(): void {
    this._webgl?.dispose();
    this._webgl = undefined;
    this._webglSceneRef = undefined;
    this._webglSig = "";
    this._webglResize?.disconnect();
    this._webglBox = undefined;
  }

  /**
   * OrbitControls' hand: one finger or the left button orbits the house (turn
   * and tilt), two fingers move it and pinch to zoom, and the right button or
   * a held Shift/Ctrl/Meta with the left button moves it like a mouse pan.
   */
  private readonly _onOrbitDown = (ev: PointerEvent): void => {
    if (ev.pointerType === "mouse" && ev.button !== 0 && ev.button !== 2) return;
    this._stopOrbitInertia();
    const plan = ev.currentTarget as HTMLElement;
    if (ev.pointerType === "touch") {
      this._orbitPts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (this._orbitPts.size === 2) {
        const [a, b] = [...this._orbitPts.values()];
        const s = this._orbitFor(this._displayConfig());
        this._orbitPinch = {
          distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
          radius: s.radius,
          mx: (a.x + b.x) / 2,
          my: (a.y + b.y) / 2,
        };
        this._orbitDrag = undefined;
        // Capture both fingers so the pinch survives leaving the card.
        for (const id of this._orbitPts.keys()) {
          try {
            plan.setPointerCapture(id);
          } catch {
            // A synthetic or already-released pointer: the pinch still works.
          }
        }
        return;
      }
    }
    if (!ev.isPrimary) return;
    const panGesture = ev.pointerType === "mouse" &&
      (ev.button === 2 || ev.shiftKey || ev.ctrlKey || ev.metaKey);
    this._orbitDrag = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      moved: false,
      mode: panGesture ? "pan" : "rotate",
      vx: 0,
      vy: 0,
      t: performance.now(),
    };
    if (ev.pointerType === "mouse" && ev.button === 2) ev.preventDefault();
  };

  private readonly _onOrbitMove = (ev: PointerEvent): void => {
    if (this._orbitPts.has(ev.pointerId)) this._orbitPts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const c = this._displayConfig();
    const box = (ev.currentTarget as HTMLElement | null)?.getBoundingClientRect();
    // The drag distances are CSS pixels, while the plan bounds are canvas
    // units: the camera step must divide by the box the finger actually
    // travels over so the picture stays under the finger.
    const viewH = box && box.height > 0 ? box.height : c.height;
    if (this._orbitPinch && this._orbitPts.size >= 2) {
      const [a, b] = [...this._orbitPts.values()];
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const fit = this._orbitFitFor(c);
      let next = orbitZoom({ ...this._orbitFor(c), radius: this._orbitPinch.radius }, this._orbitPinch.distance / distance, fit.radius);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      next = orbitPan(next, mx - this._orbitPinch.mx, my - this._orbitPinch.my, c.width, c.height, viewH);
      this._orbitPinch.mx = mx;
      this._orbitPinch.my = my;
      this._orbit = next;
      this._scheduleOrbitUpdate();
      return;
    }
    const d = this._orbitDrag;
    if (!d || ev.pointerId !== d.id) return;
    const dx = ev.clientX - d.x;
    const dy = ev.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    const now = performance.now();
    if (!d.moved) {
      d.moved = true;
      // Capture after the threshold so the click stays on a tap, and a drag
      // that leaves the card still ends with its pointerup.
      try {
        (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
      } catch {
        // A synthetic or already-released pointer: the drag still works.
      }
    }
    const cap = (v: number) => Math.max(-2, Math.min(2, v));
    const dt = Math.max(1, now - d.t);
    const ivx = cap(dx / dt);
    const ivy = cap(dy / dt);
    const first = d.vx === 0 && d.vy === 0;
    d.vx = first ? ivx : d.vx * 0.6 + ivx * 0.4;
    d.vy = first ? ivy : d.vy * 0.6 + ivy * 0.4;
    d.t = now;
    d.x = ev.clientX;
    d.y = ev.clientY;
    const s = this._orbitFor(c);
    this._orbit = d.mode === "pan"
      ? orbitPan(s, dx, dy, c.width, c.height, viewH)
      : orbitRotate(s, dx, dy, viewH);
    this._scheduleOrbitUpdate();
  };

  private readonly _onOrbitEnd = (ev: PointerEvent): void => {
    const wasTouch = this._orbitPts.has(ev.pointerId);
    const wasPinching = this._orbitPinch !== undefined;
    if (wasTouch) this._orbitPts.delete(ev.pointerId);
    if (this._orbitPts.size < 2) this._orbitPinch = undefined;
    const drag = this._orbitDrag;
    if (drag?.id === ev.pointerId) this._orbitDrag = undefined;
    if (wasPinching) {
      if (ev.type === "pointerup") this._suppressClick();
      // One finger still down: carry on moving the picture from where it is,
      // so the pan does not freeze until every finger lifts.
      if (this._orbitPts.size === 1) {
        const [id, at] = [...this._orbitPts.entries()][0]!;
        this._orbitDrag = { id, x: at.x, y: at.y, moved: true, mode: "pan", vx: 0, vy: 0, t: performance.now() };
      }
    } else if (drag?.id === ev.pointerId) {
      if (ev.type === "pointerup" && drag.moved) {
        this._suppressClick();
        // A flick keeps the camera moving for a moment, then eases out.
        const box = (ev.currentTarget as HTMLElement | null)?.getBoundingClientRect();
        const viewH = box && box.height > 0 ? box.height : undefined;
        if (viewH && performance.now() - drag.t < 80) {
          this._startOrbitInertia(drag.mode, drag.vx, drag.vy, viewH);
        }
      }
    }
    this._scheduleRemember();
  };

  private readonly _onOrbitWheel = (ev: WheelEvent): void => {
    // Safari 15+ may have already reported this pinch as a gesture event.
    if (Date.now() < this._gestureUntil) return;
    const c = this._displayConfig();
    this._stopOrbitInertia();
    const fit = this._orbitFitFor(c);
    const s = this._orbitFor(c);
    // Wheel up and a spreading pinch (negative deltaY) zoom in: a smaller
    // camera radius, the same direction as the SVG view and the touch pinch.
    const next = orbitZoom(s, Math.exp(ev.deltaY * 0.0015), fit.radius);
    // At the limits the wheel is left to the dashboard, as in the SVG view.
    if (next.radius === s.radius) return;
    ev.preventDefault();
    this._orbit = next;
    this._scheduleRemember();
    this._scheduleOrbitUpdate();
  };

  /** Safari's own trackpad pinch (WebKit): an absolute scale, like the SVG gestures. */
  private readonly _onOrbitGestureStart = (ev: Event): void => {
    if (!this._webglOn) return;
    ev.preventDefault();
    this._stopOrbitInertia();
    const c = this._displayConfig();
    this._orbitGestureRadius = this._orbitFor(c).radius;
    this._gestureUntil = Date.now() + GESTURE_TAIL_MS;
  };

  private readonly _onOrbitGestureChange = (ev: Event): void => {
    const start = this._orbitGestureRadius;
    if (!this._webglOn || start === undefined) return;
    ev.preventDefault();
    const g = ev as unknown as GestureLike;
    if (!Number.isFinite(g.scale) || g.scale <= 0) return;
    const c = this._displayConfig();
    const fit = this._orbitFitFor(c);
    this._gestureUntil = Date.now() + GESTURE_TAIL_MS;
    this._orbit = orbitZoom({ ...this._orbitFor(c), radius: start }, 1 / g.scale, fit.radius);
    this._scheduleOrbitUpdate();
  };

  private readonly _onOrbitGestureEnd = (ev: Event): void => {
    if (!this._webglOn || this._orbitGestureRadius === undefined) return;
    ev.preventDefault();
    this._orbitGestureRadius = undefined;
    this._gestureUntil = Date.now() + GESTURE_TAIL_MS;
    this._scheduleRemember();
  };

  /** Coalesce camera changes to one render per frame. */
  private _scheduleOrbitUpdate(): void {
    this._orbitFrame ??= requestAnimationFrame(() => {
      this._orbitFrame = undefined;
      this._orbitOnly = true;
      this.requestUpdate();
    });
  }

  /** Cancel a running release glide; a new gesture takes over at once. */
  private _stopOrbitInertia(): void {
    if (this._orbitInertiaFrame !== undefined) cancelAnimationFrame(this._orbitInertiaFrame);
    this._orbitInertiaFrame = undefined;
    this._orbitInertia = undefined;
  }

  /** A flick at release glides briefly, like OrbitControls damping, then stops. */
  private _startOrbitInertia(mode: "rotate" | "pan", vx: number, vy: number, viewH: number): void {
    this._stopOrbitInertia();
    if (Math.hypot(vx, vy) < 0.06) return;
    this._orbitInertia = { mode, vx, vy, viewH, last: performance.now() };
    this._orbitInertiaFrame = requestAnimationFrame((now) => this._stepOrbitInertia(now));
  }

  private _stepOrbitInertia(now: number): void {
    const it = this._orbitInertia;
    if (!it) return;
    this._orbitInertiaFrame = undefined;
    const dt = Math.min(32, Math.max(1, now - it.last));
    it.last = now;
    const c = this._displayConfig();
    const s = this._orbitFor(c);
    this._orbit = it.mode === "rotate"
      ? orbitRotate(s, it.vx * dt, it.vy * dt, it.viewH)
      : orbitPan(s, it.vx * dt, it.vy * dt, c.width, c.height, it.viewH);
    const decay = orbitInertiaDecay(dt);
    it.vx *= decay;
    it.vy *= decay;
    this._scheduleOrbitUpdate();
    if (Math.hypot(it.vx, it.vy) < 0.02) {
      this._orbitInertia = undefined;
      this._scheduleRemember();
      return;
    }
    this._orbitInertiaFrame = requestAnimationFrame((t) => this._stepOrbitInertia(t));
  }

  private readonly _onOrbitKey = (ev: KeyboardEvent): boolean => {
    if (ev.key === "Escape") {
      ev.preventDefault();
      this._stopOrbitInertia();
      this._orbit = undefined;
      this._orbitOnly = true;
      this.requestUpdate();
      this._rememberView();
      return true;
    }
    const dir = ev.key === "+" || ev.key === "=" ? 1 : ev.key === "-" ? -1 : 0;
    if (!dir || ev.ctrlKey || ev.metaKey || ev.altKey) return false;
    ev.preventDefault();
    this._orbitZoomStep(dir);
    return true;
  };

  private _orbitZoomStep(dir: 1 | -1): void {
    this._stopOrbitInertia();
    const c = this._displayConfig();
    const fit = this._orbitFitFor(c);
    this._orbit = orbitZoom(this._orbitFor(c), dir > 0 ? 1 / 1.4 : 1.4, fit.radius);
    this._orbitOnly = true;
    this.requestUpdate();
    this._scheduleRemember();
  }

  /** Both views read opening paint and travel through this replay-aware source. */
  private _openingStyle(o: Opening, renderHass: RenderHass | undefined): OpeningStyle {
    const amount = this._openingAmount(o, renderHass);
    const shutterState = o.shutterEntity ? renderHass?.states[o.shutterEntity] : undefined;
    return {
      panes: windowPanes(o).map((p) => {
        const leaf = paneOpening(o, p);
        // Vertical sliders use the same 0..100 cover position as hinged panes.
        const state = leaf.entity ? renderHass?.states[leaf.entity] : undefined;
        return { positionAware: typeof state?.attributes?.current_position === "number", amount: p.motion === "fixed" ? 0 : resolveOpeningAmount(leaf, state),
          active: p.motion !== "fixed" && openingIsActive(leaf, state) };
      }),
      color: SKIN_WALL,
      // The closed tone (issue #228). Absent, the moving parts stay
      // the wall colour, which is what a closed opening always was —
      // and that is also what an opening whose contact has dropped
      // out falls back to, so a dead sensor does not draw the same
      // emphatic "shut" as a door that really is (issue #162).
      // Guarded on `hass` for the same reason the device path is:
      // before the first states arrive every opening would read as
      // offline and the closed colour would flash off on load.
      inactive:
        !!this.hass &&
          itemIsOffline(o, o.entity ? renderHass?.states[o.entity]?.state : undefined)
          ? undefined
          : o.inactiveColor,
      positionAware: typeof (o.entity ? renderHass?.states[o.entity]?.attributes?.current_position : undefined) === "number",
      open: amount > 0,
      amount,
      tilt: this._openingTilt(o, renderHass),
      active: this._openingActive(o, renderHass),
      accent: o.activeColor ?? SKIN_ACCENT,
      // Per-leaf state for a two-sensor biparting slider (issue #145).
      second: this._openingSecond(o, renderHass),
      // External roller shutter layer (issue #74). No entity bound
      // yet → previewed shut, like a static plan.
      shutter: o.shutterEntity
        ? {
          amount: shutterAmount(shutterState, o.shutterInvert),
          active: shutterActive(shutterState, o.shutterInvert),
          style: shutterStyleOf(o),
          // The shutter's own accent, falling back to the
          // opening's and then to the skin's.
          accent: o.shutterActiveColor ?? o.activeColor ?? SKIN_ACCENT,
          flip: o.shutterFlipV,
          // Per-panel state for a two-contact hinged shutter
          // (issue #159).
          second: this._shutterSecond(o, renderHass),
        }
        : undefined,
    };
  }

  /**
   * The same style with every travelling number eased rather than jumped
   * (issue #261 review). One key per panel that moves on its own, so the two
   * leaves of a double door and a shutter over them each keep their own clock.
   *
   * `open` is recomputed from the eased travel: a door closing is still a door
   * that is open, and dropping its panels at the first frame of the movement
   * is the jump this exists to remove.
   */
  private _travelling(o: Opening, style: OpeningStyle): OpeningStyle {
    const at = (part: string, amount: number) => this._openingTween.value(`${o.id}:${part}`, amount);
    const amount = at("leaf", style.amount ?? (style.open === false ? 0 : 1));
    const shutter = style.shutter;
    return {
      ...style,
      panes: style.panes?.map((p, i) => ({ ...p, amount: at(`pane${i}`, p.amount) })),
      amount,
      open: amount > 0,
      tilt: at("tilt", style.tilt ?? 0),
      second: style.second ? { ...style.second, amount: at("leaf2", style.second.amount) } : undefined,
      shutter: shutter
        ? {
          ...shutter,
          amount: at("shutter", shutter.amount),
          second: shutter.second
            ? { ...shutter.second, amount: at("shutter2", shutter.second.amount) }
            : undefined,
        }
        : undefined,
    };
  }

  /**
   * The isometric view's standing geometry (issue #261): walls as extruded
   * boxes, cut at their doors and lowered to a sill under their windows, and
   * furniture as blocks with the plan's own glyph on top. Drawn in the
   * rotated frame, between the floor layers and the sun dimming, and painted
   * back to front so a wall hides what stands behind it.
   */
  private _renderIsoLayer(
    active: Floor,
    standingWalls: readonly Wall[],
    effectiveOpenings: readonly Opening[],
    c: FloorplanCardConfig,
    rot: number,
    _frame: DisplayFrame,
    rotTransform: string,
    drawFurniture: (f: Furniture) => SVGTemplateResult,
    furnitureTone: (f: Furniture) => string,
    renderHass: RenderHass | undefined,
    animate: boolean
  ): SVGTemplateResult {
    // Reduced motion is honoured the same way the CSS transitions are, and
    // read per render so a preference changed mid-session takes effect.
    this._openingTween.setDuration(
      animate && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? OPENING_TWEEN_MS : 0
    );
    const map = (x: number, y: number) => rotatePlanPoint(x, y, c.width, c.height, rot);
    const baseWallHeight = normalizeWallHeight(c.wallHeight);
    const outdoorWallHeight = baseWallHeight * OUTDOOR_WALL_HEIGHT_MULTIPLIER;
    const solids: IsoSolid[] = [];
    // The floors overview (`overview`): every indoor floor stands at its own
    // level with its own roof on top, so the whole house — roof and the
    // rooftop equipment's readings — is one picture. Only for an indoor active
    // floor: a courtyard already stacks the building and must keep doing it
    // exactly as before.
    const overview = c.overview === true && !active.isOutdoor;

    if (overview) {
      const stack = overviewStack(getFloors(c), renderHass ?? this.hass, baseWallHeight);
      for (const entry of stack.levels) {
        this._pushOverviewLevel(solids, entry.floor, entry.z, map, baseWallHeight, rot, renderHass);
      }
    } else if (active.isOutdoor) {
      const unzoomedAreas = (areas: readonly Area[]) =>
        this._zoomedAreaId ? areas.filter((a) => a.id !== this._zoomedAreaId) : areas;
      const unzoomedRoofs = (roofs: readonly Roof[], allAreas: readonly Area[]) => {
        if (!this._zoomedAreaId) return roofs;
        const zoomedArea = allAreas.find((a) => a.id === this._zoomedAreaId);
        return roofs.filter((r) => this._isRoofVisible(r, zoomedArea));
      };
      const floors = getFloors(c);
      const hassSource = renderHass ?? this.hass;
      const baseLevel = resolveFloorLevel(active, floors, hassSource);
      const indoorFloors = floors.filter((f) => !f.isOutdoor);
      const levelMap = new Map<number, Floor[]>();
      for (const f of indoorFloors) {
        const lvl = resolveFloorLevel(f, floors, hassSource);
        const list = levelMap.get(lvl) ?? [];
        list.push(f);
        levelMap.set(lvl, list);
      }

      const upperCoveragePolygons: (readonly AreaPoint[])[] = [];
      for (const f of floors) {
        if (resolveFloorLevel(f, floors, hassSource) >= baseLevel) {
          for (const a of f.areas) {
            if (a.points && a.points.length >= 3) {
              upperCoveragePolygons.push(a.points);
            }
          }
          if (!f.isOutdoor && f.walls.length >= 3 && f.areas.length === 0) {
            for (const ring of deadSpacesCached(f.walls, [])) {
              if (ring.length >= 3) {
                upperCoveragePolygons.push(ring);
              }
            }
          }
        }
      }

      for (const [lvl, lvlFloors] of Array.from(levelMap.entries()).sort((a, b) => a[0] - b[0])) {
        const isLower = lvl < baseLevel;
        const zOffset = (lvl - baseLevel) * outdoorWallHeight;
        const lvlWalls = lvlFloors.flatMap((f) => f.walls);
        const lvlAreas = lvlFloors.flatMap((f) => f.areas);
        const lvlOpenings = lvlFloors.flatMap((f) => f.openings);

        const visibleAreas = isLower
          ? lvlAreas.filter((a) => !isAreaCoveredByUpper(a, upperCoveragePolygons))
          : lvlAreas;

        if (visibleAreas.length > 0) {
          for (const a of visibleAreas) {
            if (!a.points || a.points.length < 3) continue;
            const mappedPts = a.points.map((p) => map(p.x, p.y));
            const tone = areaColor(a, a.entity ? renderHass?.states[a.entity]?.state : undefined) ||
              cssColorOr(a.color, outdoorZoneDefaultColor(a.zoneKind) ?? "#d6d6d6");
            solids.push(shiftIsoSolidZ({
              kind: "roof",
              id: `slab_${a.id}`,
              isSlab: true,
              base: mappedPts,
              z0: -6,
              z1: 0,
              color: tone,
              opacity: a.opacity !== undefined ? cssNumber(a.opacity, 1) : 1,
            }, zOffset));
          }
        } else if (lvlWalls.length >= 3) {
          const rings = deadSpacesCached(lvlWalls, []);
          for (let i = 0; i < rings.length; i++) {
            const ring = rings[i]!;
            if (ring.length < 3) continue;
            const centroid = polygonCentroid(ring);
            if (isLower && centroid && upperCoveragePolygons.some((poly) => pointInPolygon(poly, centroid.x, centroid.y))) {
              continue;
            }
            const mappedPts = ring.map((p) => map(p.x, p.y));
            solids.push(shiftIsoSolidZ({
              kind: "roof",
              id: `slab_ring_${lvl}_${i}`,
              isSlab: true,
              base: mappedPts,
              z0: -6,
              z1: 0,
              color: "#d6d6d6",
            }, zOffset));
          }
        }

        const mappedWalls = lvlWalls.map((w) => {
          const a = map(w.x1, w.y1);
          const b = map(w.x2, w.y2);
          return {
            id: w.id, kind: w.kind, height: w.height, x1: a.x, y1: a.y, x2: b.x, y2: b.y,
            thickness: wallThickness(w.thickness) * (isRailing(w) ? RAILING_WEIGHT : 1)
          };
        });
        const mappedOpenings = lvlOpenings.map((o) => {
          const p = map(o.x, o.y);
          return { x: p.x, y: p.y, length: o.length, angle: o.angle + rot, type: o.type, sill: o.sill };
        });

        const wSolids = wallSolids(mappedWalls, mappedOpenings, outdoorWallHeight, false, true);
        solids.push(...wSolids.map((s) => shiftIsoSolidZ(s, zOffset)));
        for (const o of lvlOpenings) {
          const h = openingWallHeight(o, lvlWalls, outdoorWallHeight);
          const oSolids = openingSolids(o, this._travelling(o, this._openingStyle(o, renderHass)), map, h);
          solids.push(...oSolids.map((s) => shiftIsoSolidZ(s, zOffset)));
        }
        const lvlRoofs = lvlFloors.flatMap((f) => getFloorRoofs(f));
        const scaledLvlRoofs: Roof[] = unzoomedRoofs(lvlRoofs, lvlAreas).map((r) => ({
          ...r,
          height: r.height !== undefined ? r.height * OUTDOOR_WALL_HEIGHT_MULTIPLIER : defaultRoofHeight(r.type ?? "gable", outdoorWallHeight),
          elevation: r.elevation !== undefined ? r.elevation * OUTDOOR_WALL_HEIGHT_MULTIPLIER : undefined,
        }));
        const rSolids = roofSolids(scaledLvlRoofs, map, outdoorWallHeight);
        solids.push(...rSolids.map((s) => shiftIsoSolidZ(s, zOffset)));
      }

      const ownWalls = standingWalls.filter((w) => !indoorFloors.some((f) => f.walls.some((iw) => isSameWallSegment(w, iw))));
      const mappedOwnWalls = ownWalls.map((w) => {
        const a = map(w.x1, w.y1);
        const b = map(w.x2, w.y2);
        return {
          id: w.id, kind: w.kind, height: w.height, x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          thickness: wallThickness(w.thickness) * (isRailing(w) ? RAILING_WEIGHT : 1)
        };
      });
      const ownOpenings = active.openings;
      const mappedOwnOpenings = ownOpenings.map((o) => {
        const p = map(o.x, o.y);
        return { x: p.x, y: p.y, length: o.length, angle: o.angle + rot, type: o.type, sill: o.sill };
      });
      solids.push(...wallSolids(mappedOwnWalls, mappedOwnOpenings, outdoorWallHeight, false, true));
      for (const o of ownOpenings) {
        const h = openingWallHeight(o, ownWalls, outdoorWallHeight);
        solids.push(...openingSolids(o, this._travelling(o, this._openingStyle(o, renderHass)), map, h));
      }
      const activeRoofs = getFloorRoofs(active);
      const scaledActiveRoofs: Roof[] = unzoomedRoofs(activeRoofs, active.areas).map((r) => ({
        ...r,
        height: r.height !== undefined ? r.height * OUTDOOR_WALL_HEIGHT_MULTIPLIER : defaultRoofHeight(r.type ?? "gable", outdoorWallHeight),
        elevation: r.elevation !== undefined ? r.elevation * OUTDOOR_WALL_HEIGHT_MULTIPLIER : undefined,
      }));
      solids.push(...roofSolids(scaledActiveRoofs, map, outdoorWallHeight));
      for (const a of unzoomedAreas(active.areas)) {
        if (!a.points || a.points.length < 3) continue;
        const mappedPts = a.points.map((p) => map(p.x, p.y));
        const tone = areaColor(a, a.entity ? renderHass?.states[a.entity]?.state : undefined) ||
          cssColorOr(a.color, outdoorZoneDefaultColor(a.zoneKind) ?? "#d6d6d6");
        const opacity = a.opacity !== undefined ? cssNumber(a.opacity, 1) : 1;
        solids.push({
          kind: "roof",
          id: `slab_${a.id}`,
          isSlab: true,
          base: mappedPts,
          z0: -6,
          z1: 0,
          color: tone,
          opacity,
        });
      }

    } else {
      const walls = standingWalls.map((w) => {
        const a = map(w.x1, w.y1);
        const b = map(w.x2, w.y2);
        return {
          id: w.id, kind: w.kind, height: w.height, x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          thickness: wallThickness(w.thickness) * (isRailing(w) ? RAILING_WEIGHT : 1)
        };
      });
      const openings = effectiveOpenings.map((o) => {
        const p = map(o.x, o.y);
        return { x: p.x, y: p.y, length: o.length, angle: o.angle + rot, type: o.type, sill: o.sill };
      });
      solids.push(...wallSolids(walls, openings, baseWallHeight, false));
      for (const o of effectiveOpenings) {
        const h = openingWallHeight(o, standingWalls, baseWallHeight);
        solids.push(...openingSolids(o, this._travelling(o, this._openingStyle(o, renderHass)), map, h));
      }
    }

    const sectionHeight = furnitureSectionHeight(c);
    const furnitureHeight = baseWallHeight * FURNITURE_HEIGHT_FRACTION;
    const lift = elevationShift(furnitureHeight, rot);
    const catalog = symbolCatalog(c.symbols);
    const effHass = this.hass && renderHass ? { ...this.hass, states: { ...this.hass.states, ...renderHass.states } } : (this.hass ?? (renderHass as unknown as HomeAssistant));
    // Under the overview the roofs cover every storey, so furniture would only
    // be drawn to be hidden; skipping it also keeps a piece from standing at
    // the bottom of the stack while its floor is two storeys up.
    const visibleFurniture = overview ? [] : active.furniture.filter(f => isFurnitureVisible(f, effHass));
    const modelEntries = visibleFurniture.flatMap(furniture => {
      const model = c.furniture3d === true ? catalog[furniture.type]?.model3d : undefined;
      return model ? [{ furniture, model, color: furnitureTone(furniture), elevation: catalog[furniture.type]?.elevation }] : [];
    });
    const modelSolids = this._furnitureModelCache.project(modelEntries,
      { width: c.width, height: c.height, rotation: rot, sectionHeight, wallHeight: baseWallHeight }, map);
    for (const f of visibleFurniture) {
      const cached = modelSolids.get(f);
      if (cached) {
        solids.push(...cached);
        continue;
      }
      // A piece that hangs rather than stands — an awning under the eaves
      // (issue #196) — is a sheet between its symbol's two heights.
      const elevation = findSymbol(catalog, f.type)?.elevation;
      const raised = elevation?.to !== undefined && elevation.from >= 0 && elevation.to <= 1 && elevation.to > elevation.from ? { from: elevation.from, to: elevation.to } : undefined;
      const top = raised ? baseWallHeight * raised.to : furnitureHeight;
      const up = raised ? elevationShift(top, rot) : lift;
      solids.push(
        furnitureSolid(
          f,
          map,
          top,
          furnitureTone(f),
          svg`<g transform=${rotTransform || nothing}>
                <g transform="translate(${up.x} ${up.y})">${drawFurniture(f)}</g>
              </g>`,
          raised ? baseWallHeight * raised.from : 0
        )
      );
    }
    const allOpenings = [
      ...active.openings,
      ...getFloors(c).filter((f) => !f.isOutdoor).flatMap((f) => f.openings),
    ];
    const byId = new Map(allOpenings.map((o) => [o.id, o]));
    const allAreas = getFloors(c).flatMap((f) => f.areas);
    const allRoofs = getFloors(c).flatMap((f) => getFloorRoofs(f));
    const areaById = new Map(allAreas.map((a) => [a.id, a]));
    const roofById = new Map(allRoofs.map((r) => [r.id, r]));
    const roofFloorById = new Map<string, Floor>();
    for (const fl of getFloors(c)) {
      for (const r of getFloorRoofs(fl)) {
        roofFloorById.set(r.id, fl);
      }
    }
    const furnitureById = new Map(active.furniture.map(f => [f.id, f]));
    const modelHitIds = new Set<string>();
    const solidEdges = c.appearance === "line-art" ? solidEdgeRenderer(solids, LINE_INK) : undefined;
    return renderIsoSolids(solids, (solid, drawing) => {
      if (solidEdges) drawing = svg`${drawing}${solidEdges(solid)}`;
      const f = solid.kind === "furniture" && solid.id ? furnitureById.get(solid.id) : undefined;
      if (c.furniture3d === true && f && solid.id && catalog[f.type]?.model3d) {
        const keyboard = !modelHitIds.has(solid.id);
        modelHitIds.add(solid.id);
        let focus: SVGTemplateResult | undefined;
        if (keyboard) {
          const model = catalog[f.type]!.model3d!;
          const height = Math.min(furnitureModelBounds(f, model, catalog[f.type]?.elevation).top, sectionHeight);
          const footprint = furnitureSolid(f, map, height, furnitureTone(f)).base;
          const xs = footprint.map(p => p.x - height), ys = footprint.map(p => p.y - height);
          focus = svg`<rect class="fp-furniture-focus" aria-hidden="true"
            x=${Math.min(...xs) - FURNITURE_FOCUS_PAD} y=${Math.min(...ys) - FURNITURE_FOCUS_PAD}
            width=${Math.max(...xs) - Math.min(...xs) + 2 * FURNITURE_FOCUS_PAD}
            height=${Math.max(...ys) - Math.min(...ys) + 2 * FURNITURE_FOCUS_PAD} />`;
        }
        return this._furnitureHit(f, drawing, c, getFloors(c), active.id, { keyboard, focus });
      }
      if (solid.kind === "roof" && solid.id && !solid.isSlab) {
        let a = areaById.get(solid.id);
        if (!a) {
          const roof = roofById.get(solid.id);
          if (roof && roof.points && roof.points.length >= 3) {
            const rc = polygonCentroid(roof.points);
            if (rc) {
              const rfFloor = roofFloorById.get(solid.id);
              if (rfFloor) {
                a = rfFloor.areas.find((ar) => ar.points && ar.points.length >= 3 && pointInPolygon(ar.points, rc.x, rc.y));
              }
              if (!a) {
                a = allAreas.find((ar) => ar.points && ar.points.length >= 3 && pointInPolygon(ar.points, rc.x, rc.y));
              }
            }
          }
        }
        if (a) {
          const acts = areaHasActions(a);
          return svg`<g class="fp-iso-roof-button"
              role=${acts ? "button" : nothing} tabindex=${acts ? "0" : nothing}
              aria-label=${a.name || a.id}
              @action=${(ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>) => this._onAreaAction(ev, a)}
              .actionHandler=${actionHandler(this._areaGestures(a))}>${drawing}</g>`;
        }
      }
      if (solid.kind !== "panel" && solid.kind !== "opening-hit") return drawing;
      const o = byId.get(solid.id!);
      if (!o || !openingIsPressable(o, this._featuresOf)) return drawing;
      const target = solid.kind === "opening-hit";
      return svg`<g class="fp-iso-opening-button"
          role=${target ? "button" : nothing} tabindex=${target ? "0" : nothing}
          aria-label=${target ? (o.entity ? entityNameText(renderHass, o.entity) ?? o.entity : o.shutterEntity ?? o.type) : nothing}
          @action=${(ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>) => this._onOpeningAction(ev, o)}
          .actionHandler=${actionHandler({
        hasHold: hasAction(this._openingPress(o, "hold")?.config),
        hasDoubleClick: hasAction(this._openingPress(o, "double_tap")?.config),
      })}>${drawing}</g>`;
    });
  }

  /**
   * One storey of the floors overview: its floor slab, its walls with their
   * doors and windows cut in, and its roof — all lifted to that floor's own
   * level (`z`).
   *
   * Deliberately the same pieces the indoor 3D view draws for one floor, so a
   * stacked plan reads as the floors the owner already knows. What is left out
   * is what only makes sense on the active floor: furniture (hidden under the
   * roofs), device badges and the sun's light.
   */
  private _pushOverviewLevel(
    solids: IsoSolid[],
    floor: Floor,
    z: number,
    map: (x: number, y: number) => { x: number; y: number },
    wallHeight: number,
    rot: number,
    renderHass: RenderHass | undefined
  ): void {
    // The floor plate: the room polygons when the floor has them, else the
    // spaces its walls enclose — the same fallback the courtyard stack uses.
    const areas = floor.areas.filter((a) => a.points && a.points.length >= 3);
    if (areas.length) {
      for (const a of areas) {
        const tone =
          areaColor(a, a.entity ? renderHass?.states[a.entity]?.state : undefined) ||
          cssColorOr(a.color, "#d6d6d6");
        solids.push(shiftIsoSolidZ({
          kind: "roof",
          id: `slab_${a.id}`,
          isSlab: true,
          base: a.points.map((p) => map(p.x, p.y)),
          z0: -6,
          z1: 0,
          color: tone,
          opacity: a.opacity !== undefined ? cssNumber(a.opacity, 1) : 1,
        }, z));
      }
    } else if (floor.walls.length >= 3) {
      const rings = deadSpacesCached(floor.walls, []).filter((ring) => ring.length >= 3);
      for (let i = 0; i < rings.length; i++) {
        solids.push(shiftIsoSolidZ({
          kind: "roof",
          id: `slab_ring_${floor.id}_${i}`,
          isSlab: true,
          base: rings[i]!.map((p) => map(p.x, p.y)),
          z0: -6,
          z1: 0,
          color: "#d6d6d6",
        }, z));
      }
    }

    const mappedWalls = floor.walls.map((w) => {
      const a = map(w.x1, w.y1);
      const b = map(w.x2, w.y2);
      return {
        id: w.id, kind: w.kind, height: w.height, x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        thickness: wallThickness(w.thickness) * (isRailing(w) ? RAILING_WEIGHT : 1),
      };
    });
    const mappedOpenings = floor.openings.map((o) => {
      const p = map(o.x, o.y);
      return { x: p.x, y: p.y, length: o.length, angle: o.angle + rot, type: o.type, sill: o.sill };
    });
    solids.push(
      ...wallSolids(mappedWalls, mappedOpenings, wallHeight, false).map((s) => shiftIsoSolidZ(s, z))
    );
    for (const o of floor.openings) {
      const h = openingWallHeight(o, floor.walls, wallHeight);
      const oSolids = openingSolids(o, this._travelling(o, this._openingStyle(o, renderHass)), map, h);
      solids.push(...oSolids.map((s) => shiftIsoSolidZ(s, z)));
    }

    // The roof belongs to the storey it covers, so it rises from that floor's
    // wall tops and not from the ground.
    const roofs = getFloorRoofs(floor);
    if (roofs.length) {
      solids.push(...roofSolids(roofs, map, wallHeight).map((s) => shiftIsoSolidZ(s, z)));
    }
  }

  private _renderShutterMark(
    o: Opening,
    c: FloorplanCardConfig,
    rot: number,
    scale: OverlayScale,
    renderHass: RenderHass | undefined
  ): TemplateResult {
    const id = o.shutterEntity!;
    const st = renderHass?.states[id];
    const open = shutterAmount(st, o.shutterInvert) > 0;
    const active = shutterActive(st, o.shutterInvert);
    const icon = shutterMarkIcon(o, st, open, this.hass?.entities?.[id]?.icon);
    const accent = cssColor(o.shutterActiveColor ?? o.activeColor) ?? SKIN_ACCENT;
    const at = shutterMarkPoint(o);
    const { p, d } = this._display(at.x, at.y, c, rot);
    // Pushed clear of the opening by the badge's own size as well as by the
    // canvas offset, so the tap target underneath stays reachable. In the
    // badge's own unit: fixed pixels never shrink with the plan, and would
    // otherwise cover the opening on a large canvas in a narrow card.
    const n = this._displayDirection(shutterMarkNormal(o, rot), c, rot);
    const step = overlayLength(SHUTTER_MARK_PIXEL_OFFSET, scale);
    const push = `translate(calc(${n.x} * ${step}), calc(${n.y} * ${step}))`;
    const box = overlayLength(SHUTTER_MARK_SIZE, scale);
    const name = entityNameText(renderHass, id) ?? id;
    return html`
      <div
        class="shutter-mark ${active ? "on" : "off"}"
        data-entity=${cssEntityId(id) ?? nothing}
        style="left:${(p.x / d.w) * 100}%; top:${(p.y / d.h) * 100}%;
               width:${box};height:${box};
               transform:translate(-50%,-50%) ${push};--fp-active:${accent};"
        title="${name} · ${entityStateText(renderHass, id)}"
        role="button"
        tabindex="0"
        @action=${() => {
        if (this.hass) executeAction(this, this.hass, { entity: id }, { action: "more-info" });
      }}
        .actionHandler=${actionHandler({})}
      >
        <ha-icon
          icon=${icon}
          style="--mdc-icon-size:${overlayLength(SHUTTER_MARK_ICON_SIZE, scale)};"
        ></ha-icon>
      </div>
    `;
  }

  /**
   * The opening's own badge (issue #154 follow-up) — the same circle as the
   * shutter's, for the entity the opening symbol itself draws.
   *
   * Opt-in, because most symbols need no help: a leaf that has swung and a
   * panel that has slid are both still on screen, in the accent, saying so. A
   * roll-up is the one that isn't — its curtain leaves the floor plane, and
   * wide open the gap holds a single coloured line. That line is honest and
   * easy to miss, so this puts the entity's own open/closed glyph beside it.
   *
   * It sits on the far side of the wall from the shutter's badge, which is
   * what keeps the two from stacking on an opening that draws both.
   */
  private _renderOpeningMark(
    o: Opening,
    c: FloorplanCardConfig,
    rot: number,
    scale: OverlayScale,
    renderHass: RenderHass | undefined
  ): TemplateResult {
    const id = o.entity!;
    const st = renderHass?.states[id];
    const open = this._openingAmount(o, renderHass) > 0 || this._openingTilted(o, renderHass);
    const active = this._openingActive(o, renderHass);
    const icon = openingMarkIcon(o, st, open, this.hass?.entities?.[id]?.icon);
    const accent = cssColor(o.activeColor) ?? SKIN_ACCENT;
    const at = openingMarkPoint(o);
    const { p, d } = this._display(at.x, at.y, c, rot);
    const n = this._displayDirection(openingMarkNormal(o, rot), c, rot);
    const step = overlayLength(SHUTTER_MARK_PIXEL_OFFSET, scale);
    const push = `translate(calc(${n.x} * ${step}), calc(${n.y} * ${step}))`;
    const box = overlayLength(SHUTTER_MARK_SIZE, scale);
    const name = entityNameText(renderHass, id) ?? id;
    return html`
      <div
        class="shutter-mark ${active ? "on" : "off"}"
        data-entity=${cssEntityId(id) ?? nothing}
        style="left:${(p.x / d.w) * 100}%; top:${(p.y / d.h) * 100}%;
               width:${box};height:${box};
               transform:translate(-50%,-50%) ${push};--fp-active:${accent};"
        title="${name} · ${entityStateText(renderHass, id)}"
        role="button"
        tabindex="0"
        @action=${() => {
        if (this.hass) executeAction(this, this.hass, { entity: id }, { action: "more-info" });
      }}
        .actionHandler=${actionHandler({})}
      >
        <ha-icon
          icon=${icon}
          style="--mdc-icon-size:${overlayLength(SHUTTER_MARK_ICON_SIZE, scale)};"
        ></ha-icon>
      </div>
    `;
  }

  /**
   * Switch to a floor, from the switcher or from a staircase (issue #121).
   *
   * Shared so the two cannot drift apart on the things that are easy to
   * forget: remembering the choice for the next preview the editor builds, and
   * dropping a zoom that belonged to the floor being left.
   */
  private _goToFloor(floors: readonly Floor[], id: string): void {
    const wasSameFloor = this._activeFloorId === id;
    this._activeFloorId = id;
    lastViewedFloor.set(floorMemoryKey(floors), id);
    this._zoomedAreaId = undefined;

    if (wasSameFloor || !this.hass || !this._config?.historyReplay?.enabled) return;
    this._replayController.resetForFloorChange();
  }

  /** Tapping a room zooms the plan in to it; tapping the same room again zooms back out. */
  private _onAreaClick(a: Area): void {
    this._zoomedAreaId = this._zoomedAreaId === a.id ? undefined : a.id;
  }

  /** Both room polygons and 3D roofs use the same recognizer. Ordinary taps stay immediate. */
  private _areaGestures(a: Area) {
    const zoom = areaZoomGesture(a);
    return {
      hasHold: zoom === "hold" || hasAction(areaActionForGesture(a, "hold")?.config),
      hasDoubleClick: zoom === "double_tap" || hasAction(areaActionForGesture(a, "double_tap")?.config),
    };
  }

  private _onAreaAction(
    ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>,
    a: Area,
  ): void {
    const press = areaActionForGesture(a, ev.detail.action);
    if (!press) {
      if (ev.detail.action === areaZoomGesture(a)) this._onAreaClick(a);
      return;
    }
    if (!this.hass) return;
    executeAction(this, this.hass, { entity: press.entity }, press.config);
  }

  /**
   * A gesture on a piece of furniture (issue #284): its configured action, or —
   * for a tap with nothing configured — the floor change it already did.
   *
   * The same shape as `_onAreaAction`, and for the same reason: every plan
   * drawn before furniture had actions has three unset gestures, so a
   * staircase still changes floor on tap and nothing else answers at all.
   */
  private _onFurnitureAction(
    ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>,
    f: Furniture,
    floors: readonly Floor[],
    to: string | undefined,
  ): void {
    const press = this._furniturePress(f, ev.detail.action);
    if (!press) {
      if (ev.detail.action === "tap" && to) this._goToFloor(floors, to);
      return;
    }
    if (!this.hass) return;
    executeAction(this, this.hass, { entity: press.entity }, press.config);
  }

  /**
   * What a piece of furniture answers to, or `undefined` for an inert piece.
   *
   * Shared by the two places its gestures can live: the visible icon, and —
   * with `showIcon: false` (issue #362) — the drawing itself. Both must agree
   * on the name, the gestures and which timers to arm, or hiding the icon
   * would quietly change what a tap does.
   */
  /** The action a gesture on the piece runs, including the device default for `device: true`. */
  private _furniturePress(
    f: Furniture,
    gesture: "tap" | "hold" | "double_tap",
  ): { entity?: string; config: ActionConfig } | undefined {
    const configured = furnitureActionForGesture(f, gesture);
    if (configured) return configured;
    if (gesture === "tap" && f.device === true && f.entity) {
      return { entity: f.entity, config: defaultItemAction(f.entity) };
    }
    return undefined;
  }

  private _furnitureDeviceIcon(f: Furniture, renderHass?: RenderHass): string {
    const st = f.entity ? renderHass?.states[f.entity] : undefined;
    return resolveItemIcon(
      { entity: f.entity, kind: "switch", icon: f.icon, attribute: f.attribute, stateColor: f.stateColor },
      st,
      f.entity ? this.hass?.entities?.[f.entity]?.icon : undefined,
    );
  }

  private _furnitureDeviceLabel(f: Furniture, renderHass?: RenderHass): string {
    if (f.device !== true || !f.entity) return "";
    return itemBadgeLabel(renderHass, {
      entity: f.entity,
      kind: "switch",
      showState: f.showState === true,
      showName: f.showName === true,
      name: f.name,
      attribute: f.attribute,
    } as Partial<FloorItem>);
  }

  private _furnitureControl(
    f: Furniture,
    c: FloorplanCardConfig,
    floors: readonly Floor[],
    activeId: string,
  ) {
    const to = furnitureFloorTarget(f, floors, activeId, c.defaultFloor);
    const runs = (gesture: "tap" | "hold" | "double_tap"): boolean => {
      const press = this._furniturePress(f, gesture);
      return !!press && gestureDoesSomething({ entity: press.entity }, press.config);
    };
    const hasTap = runs("tap");
    const hasHold = runs("hold");
    const hasDoubleClick = runs("double_tap");
    // A configured tap, even `none` or an unusable action, suppresses navigation.
    const goesToFloor = !!to && !this._furniturePress(f, "tap");
    if (!goesToFloor && !hasTap && !hasHold && !hasDoubleClick) return undefined;

    const tappable = hasTap || goesToFloor;
    const floorName = floors.find((floor) => floor.id === to)?.name;
    const name = goesToFloor
      ? (floorName ? `Go to ${floorName}` : "Go to the next floor")
      : furnitureAccessibleName(f, this.hass, symbolCatalog(c.symbols));
    const gestures = [tappable && "Tap", hasHold && "Hold", hasDoubleClick && "Double-tap"]
      .filter(Boolean).join(", ");
    const icon = f.device === true && f.entity
      ? this._furnitureDeviceIcon(f)
      : goesToFloor
      ? (floors.findIndex((floor) => floor.id === to) > floors.findIndex((floor) => floor.id === activeId)
        ? "mdi:stairs-up" : "mdi:stairs-down")
      : hasTap ? "mdi:gesture-tap" : hasHold ? "mdi:gesture-tap-hold" : "mdi:gesture-double-tap";
    const onAction = (ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>) =>
      this._onFurnitureAction(ev, f, floors, to);
    const onKeydown = (ev: KeyboardEvent) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      // Keyboard activation is always a tap, never the pointer's hold or
      // double-tap recognizer. Register before actionHandler's listener.
      ev.stopImmediatePropagation();
      if (tappable && !ev.repeat) {
        this._onFurnitureAction(new CustomEvent("action", { detail: { action: "tap" } }), f, floors, to);
      }
    };
    return { tappable, hasHold, hasDoubleClick, name, gestures, icon, onAction, onKeydown };
  }

  /**
   * The furniture drawing as its own hit target, for a piece whose icon is
   * hidden (issue #362). A piece with an icon, or with nothing to do, is
   * drawn as-is and passes taps through to the room (#323).
   */
  private _furnitureHit(
    f: Furniture,
    drawn: SVGTemplateResult,
    c: FloorplanCardConfig,
    floors: readonly Floor[],
    activeId: string,
    modelHit?: { keyboard: boolean; focus?: SVGTemplateResult },
  ): SVGTemplateResult {
    if (f.showIcon !== false) return drawn;
    const ctl = this._furnitureControl(f, c, floors, activeId);
    if (!ctl) return drawn;
    // Depth sorting splits a model across siblings. Only one part represents
    // the furniture in the accessibility tree; every part still accepts pointers.
    const accessible = modelHit?.keyboard ?? true;
    // An SVG tooltip is a <title> child; a title= attribute does nothing here.
    return svg`<g class="fp-furniture-hit"
        data-id=${cssIdent(f.id) ?? nothing}
        role=${accessible ? (ctl.tappable ? "button" : "group") : nothing}
        aria-hidden=${accessible ? nothing : "true"}
        tabindex=${ctl.tappable && (modelHit?.keyboard ?? true) ? "0" : nothing}
        aria-label=${accessible ? ctl.name : nothing}
        aria-description=${accessible ? `${ctl.gestures} actions` : nothing}
        @action=${ctl.onAction}
        @keydown=${accessible ? ctl.onKeydown : nothing}
        .actionHandler=${actionHandler({ hasHold: ctl.hasHold, hasDoubleClick: ctl.hasDoubleClick })}>
      <title>${`${ctl.name} · ${ctl.gestures}`}</title>
      ${drawn}
      ${modelHit ? modelHit.focus : svg`<rect class="fp-furniture-focus" aria-hidden="true"
          x=${-f.w / 2 - FURNITURE_FOCUS_PAD} y=${-f.h / 2 - FURNITURE_FOCUS_PAD}
          width=${f.w + FURNITURE_FOCUS_PAD * 2} height=${f.h + FURNITURE_FOCUS_PAD * 2}
          rx=${FURNITURE_FOCUS_PAD}
          transform="translate(${f.x} ${f.y}) rotate(${f.angle ?? 0})" />`}
    </g>`;
  }

  /** Device-mode furniture: the drawing stays, the round control becomes a device badge. */
  private _renderFurnitureDevice(
    f: Furniture,
    c: FloorplanCardConfig,
    rot: number,
    scale: OverlayScale,
    floors: readonly Floor[],
    activeId: string,
    renderHass?: RenderHass,
  ): TemplateResult | typeof nothing {
    const showIcon = f.showIcon !== false;
    const labelText = this._furnitureDeviceLabel(f, renderHass);
    const ctl = this._furnitureControl(f, c, floors, activeId);
    if (!showIcon && !labelText) return nothing;
    const st = f.entity ? renderHass?.states[f.entity] : undefined;
    const on = entityIsActive(f.entity, st?.state);
    const rawValue = itemRawValue({ entity: f.entity, attribute: f.attribute }, st);
    const stateColor = cssColor(resolveStateColor(f.stateColor, rawValue));
    const activeColor = cssColor(f.activeColor);
    const labelColor = stateColor;
    const badgeInk = contrastText(
      resolvePaletteColor(stateColor ?? (on ? activeColor : undefined), c.palette),
    );
    const symbol = symbolCatalog(c.symbols)[f.type];
    const model = c.furniture3d === true ? symbol?.model3d : undefined;
    const bounds = model ? furnitureModelBounds(f, model, symbol?.elevation) : undefined;
    if (bounds && (bounds.height <= 0 || bounds.bottom >= furnitureSectionHeight(c))) return nothing;
    const height = model ? Math.min(bounds!.top, furnitureSectionHeight(c))
      : normalizeWallHeight(c.wallHeight) * FURNITURE_HEIGHT_FRACTION;
    const { p, d } = this._display(f.x, f.y, c, rot, height);
    const size = cssNumber(f.iconSize, FURNITURE_ICON_SIZE);
    const box = overlayLength(size, scale);
    const iconSize = overlayLength(itemIconSize(size), scale);
    const position = labelPositionOf(f);
    const side: LabelSide = position === "auto" ? "below" : position;
    const icon = showIcon && ctl ? this._furnitureDeviceIcon(f, renderHass) : "";
    const name = labelText || f.name || (f.entity ? entityNameText(renderHass, f.entity) : undefined) || f.entity || "";
    const title = ctl ? `${ctl.name} · ${ctl.gestures}` : name;
    return html`<div
        class="item fp-furniture-device ${on ? "on" : "off"} ${stateColor ? "state-colored" : ""} ${ctl ? "interactive" : ""}"
        data-id=${cssIdent(f.id) ?? nothing}
        data-entity=${cssEntityId(f.entity) ?? nothing}
        style="left:${(p.x / d.w) * 100}%;top:${(p.y / d.h) * 100}%;${stateColor ? `--fp-state:${stateColor};` : ""}${activeColor ? `--fp-active:${activeColor};` : ""}${badgeInk ? `--fp-ink:${badgeInk};` : ""}"
        title=${title}
        role=${ctl ? (ctl.tappable ? "button" : "group") : nothing}
        tabindex=${ctl?.tappable ? "0" : nothing}
        aria-label=${ctl ? ctl.name : nothing}
        aria-description=${ctl ? `${ctl.gestures} actions` : nothing}
        @action=${ctl ? ctl.onAction : nothing}
        @keydown=${ctl ? ctl.onKeydown : nothing}
        .actionHandler=${ctl ? actionHandler({ hasHold: ctl.hasHold, hasDoubleClick: ctl.hasDoubleClick }) : undefined}>
      ${showIcon && ctl
        ? html`<div class="badge fp-furniture-link" style="width:${box};height:${box};">
            <ha-icon icon=${icon} aria-hidden="true" style="--mdc-icon-size:${iconSize};"></ha-icon>
          </div>`
        : nothing}
      ${labelText
        ? html`<span
              class="label ${showIcon && ctl ? "" : "inflow"} label-${side}"
              style="font-size:${overlayLength(itemLabelSize(f.labelSize), scale)};${labelColor ? `color:${labelColor};` : ""}"
              >${labelText}</span
            >`
        : nothing}
    </div>`;
  }

  /** The visible control owns gestures; the furniture drawing always lets room taps through. */
  private _renderFurnitureAction(
    f: Furniture,
    c: FloorplanCardConfig,
    rot: number,
    scale: OverlayScale,
    floors: readonly Floor[],
    activeId: string,
    renderHass?: RenderHass,
  ): TemplateResult | typeof nothing {
    if (f.device === true) return this._renderFurnitureDevice(f, c, rot, scale, floors, activeId, renderHass);
    // Hidden (issue #362): the drawing takes the gestures instead.
    if (f.showIcon === false) return nothing;
    const ctl = this._furnitureControl(f, c, floors, activeId);
    if (!ctl) return nothing;
    // Upright HTML, anchored to the same elevated centre as the SVG glyph.
    // Floor-level coordinates would leave the control below the table in 3D.
    const frame = this._frame(c, rot);
    const at = rotatePlanPoint(f.x, f.y, c.width, c.height, rot);
    const symbol = symbolCatalog(c.symbols)[f.type];
    const model = c.furniture3d === true ? symbol?.model3d : undefined;
    const bounds = model ? furnitureModelBounds(f, model, symbol?.elevation) : undefined;
    if (bounds && (bounds.height <= 0 || bounds.bottom >= furnitureSectionHeight(c))) return nothing;
    const height = model ? Math.min(bounds!.top, furnitureSectionHeight(c))
      : normalizeWallHeight(c.wallHeight) * FURNITURE_HEIGHT_FRACTION;
    const p = projectPlanPoint(at.x, at.y, frame, height);
    const d = projectedCanvasSize(frame);
    // Sized like every other badge (issue #362): screen pixels under
    // `overlayScale: fixed`, canvas units under `plan` — otherwise a plan that
    // shrinks its devices with the card leaves these circles towering over
    // the furniture they sit on.
    const box = overlayLength(FURNITURE_ICON_SIZE, scale);
    return html`<div
        class="fp-furniture-link"
        data-id=${cssIdent(f.id) ?? nothing}
        style="left:${(p.x / d.w) * 100}%;top:${(p.y / d.h) * 100}%;width:${box};height:${box};"
        title=${`${ctl.name} · ${ctl.gestures}`}
        role=${ctl.tappable ? "button" : "group"}
        tabindex=${ctl.tappable ? "0" : nothing}
        aria-label=${ctl.name}
        aria-description=${`${ctl.gestures} actions`}
        @action=${ctl.onAction}
        @keydown=${ctl.onKeydown}
        .actionHandler=${actionHandler({ hasHold: ctl.hasHold, hasDoubleClick: ctl.hasDoubleClick })}>
      <ha-icon
        icon=${ctl.icon}
        aria-hidden="true"
        style="--mdc-icon-size:${overlayLength(FURNITURE_ICON_GLYPH, scale)};"
      ></ha-icon>
    </div>`;
  }

  private _renderBadge(item: FloorItem, rot: number, scale: OverlayScale, renderHass: RenderHass | undefined): TemplateResult {
    const size = cssNumber(item.size, DEFAULT_ITEM_SIZE);
    const box = overlayLength(size, scale);
    // Animation goes on the inner ha-icon, not the badge: the badge carries
    // the user's `angle` rotation, and a spin on the same element would
    // overwrite it.
    // From the state being *drawn*, not the live one. Everything else in this
    // badge — the glyph, the reading — comes from `renderHass`, and an
    // animation resolved from `this.hass` disagrees with all of it the moment
    // replay moves the head: a motion sensor pulsing because something is
    // happening now, on a plan showing an hour ago.
    const st = item.entity ? renderHass?.states[item.entity] : undefined;
    const anim = resolveIconAnimation(item, st?.state, st?.attributes);
    // "Show the reading, not a picture" (issue #106). Same badge — size, angle,
    // state colour, ripple stacking all unchanged — with the glyph swapped for
    // the number. A device with nothing numeric to show keeps its icon.
    const value = badgeContentOf(item) === "value" ? badgeValue(renderHass, item) : undefined;
    // A face instead of a glyph (issue #420), in the same badge box so the
    // ring, state colour and offline mark are untouched. The URL is resolved
    // against the live `hass` (an origin, not a state), the picture itself off
    // the state being drawn.
    const hass = this.hass;
    const picture = badgePictureOf(item, st, hass?.hassUrl ? (p) => hass.hassUrl!(p) : undefined);
    // A filling icon (issue #421) reads the value the colour rules judge.
    const fill = badgeFillFraction(item, itemRawValue(item, st));
    const iconSize = overlayLength(itemIconSize(size), scale);
    return html`
      <div
        class="badge"
        style="width:${box};height:${box};transform:rotate(${overlayAngle(cssNumber(item.angle, 0), rot)}deg);"
      >
        ${picture && !this._failedPictures.has(picture)
        ? html`<img
              class="badge-picture"
              src=${picture}
              alt=""
              loading="lazy"
              draggable="false"
              @error=${() => this._pictureFailed(picture)}
            />`
        : value
        ? html`<span
              class="badge-value"
              style="font-size:${overlayLength(badgeValueSize(size, value), scale)};"
              >${value}</span
            >`
        : fill !== undefined
          ? renderBadgeFill(this._itemIcon(item, renderHass), fill, iconSize, anim)
          : html`<ha-icon
              class=${anim ? `anim-${anim}` : ""}
              icon=${this._itemIcon(item, renderHass)}
              style="--mdc-icon-size:${iconSize};"
            ></ha-icon>`}
      </div>
    `;
  }

  /** A badge picture would not load: draw the icon instead (issue #420). */
  private _pictureFailed(url: string): void {
    if (this._failedPictures.has(url)) return;
    this._failedPictures.add(url);
    this.requestUpdate();
  }

  /**
   * Start the ink ripple at the point that was actually touched (issue #134).
   * Positions are real screen pixels off the event, so they are unaffected by
   * overlayScale — the ink lands where the finger did at any plan scale.
   *
   * The position cannot come from CSS — only the event knows where the finger
   * landed — so it is handed over as two custom properties and the animation
   * itself stays in the stylesheet.
   *
   * Restarting needs the reflow: re-adding a class whose animation is still
   * running is a no-op, so a quick second tap would draw nothing at all.
   * Listeners are passive and only write style, so the gesture detection in
   * `actionHandler` is untouched.
   */
  private _startInk(ev: PointerEvent): void {
    const item = ev.currentTarget as HTMLElement | null;
    const ink = item?.querySelector<HTMLElement>(".press-ink");
    if (!ink) return;
    const box = item!.getBoundingClientRect();
    ink.style.setProperty("--fp-ink-x", `${ev.clientX - box.left}px`);
    ink.style.setProperty("--fp-ink-y", `${ev.clientY - box.top}px`);
    ink.classList.remove("inking");
    void ink.offsetWidth;
    ink.classList.add("inking");
  }

  private _renderItem(
    item: FloorItem,
    c: FloorplanCardConfig,
    rot: number,
    scale: OverlayScale,
    renderHass: RenderHass | undefined,
    /** Where a following device's room is (FloorItem.follow), overriding x/y. */
    followAt?: { x: number; y: number }
  ): TemplateResult {
    const on = this._isOn(item, renderHass);
    // Name/state composition lives in itemBadgeLabel, including #39's
    // no-entity guard (an unbound device gets no state line).
    const labelText = itemBadgeLabel(renderHass, item);
    const position = labelPositionOf(item);
    const autoKey = position === "auto" ? autoLabelKey(item) : undefined;
    // An auto label renders `below` until it has been measured, and stays
    // there wherever it cannot be (the 3D view).
    const side: LabelSide =
      autoKey === undefined
        ? (position as LabelSide)
        : (this._autoLabelsMeasurable && this._autoSides.get(autoKey)) || "below";
    if (autoKey !== undefined && labelText) this._autoLabelSig.push(`${autoKey}:${labelText.length}`);
    // Threshold color (issue #68), judged on the displayed value (attribute
    // when set, else the state). cssColor gates the config string (#64).
    const st = item.entity ? renderHass?.states[item.entity] : undefined;
    const rawValue = itemRawValue(item, st);
    // One resolved colour drives the whole element (issue #79 follow-up): the
    // label *and* the badge. A sensor is never "on", so tying the badge to the
    // active state alone left threshold colours invisible on exactly the
    // devices they were written for.
    const stateColor = cssColor(resolveStateColor(item.stateColor, rawValue));
    const labelColor = itemLabelColor(item, stateColor);
    // Offline (issue #162): the entity is unavailable, unknown, or gone from
    // Home Assistant altogether. Guarded on `hass` — before the first states
    // arrive every device would answer "offline" and the plan would flash
    // grey on load.
    const offline = !!this.hass && itemIsOffline(item, st?.state);

    // Hide badge by state or operator (preserve layout space via CSS
    // visibility). Judged on the same instant as everything else it sits
    // beside: the condition can name a *different* entity, and reading that
    // one live would hide or show a badge on grounds the rest of the plan
    // cannot see.
    const isBadgeHidden = itemBadgeHidden(item, st?.state, renderHass);
    // "none" is the old `showIcon: false` — no badge, label only (issue #106).
    const showIcon = badgeContentOf(item) !== "none";

    const display = item.display ?? "badge";
    // Per-device active color (issue #79). Ripples follow it too, so a device
    // given one color does not come out yellow-badged with a blue ring.
    // State rules win over the fixed active colour — they are the more
    // specific statement about what this element should look like right now.
    // A colour-capable bulb badges itself its own colour, dimmed with its
    // brightness (issue #106, @ombre33) — but only below anything the user
    // stated explicitly, and only when the bulb actually reports a colour.
    const lightColor = lightBadgePaint(st);
    const activeColor = cssColor(item.activeColor) ?? lightColor;
    // The off colour (issue #228): "users could specify separate colors for
    // switches or doors when they are on/open and off/closed". Only painted
    // while the device is actually inactive — `on` comes from entityIsActive,
    // so this means off for a switch, closed for a cover and locked for a
    // lock without the plan having to name each word.
    //
    // It stands down for an offline entity, and that is not a detail. An
    // entity that has dropped out is not active either, so without this a dead
    // cover would wear the same confident red as one that is genuinely shut —
    // identical under `offlineStyle: none`, which draws no fading at all. That
    // is exactly the picture issue #162 exists to prevent: "we have no
    // reading" must not be told as "the reading is closed", least of all in
    // the loudest colour on the plan. A device with no entity bound is not
    // offline (issue #39's plain markers), so a shut window with no sensor
    // still paints.
    const inactiveColor = on || offline ? undefined : cssColor(item.inactiveColor);
    const rippleColor =
      item.rippleColor ?? stateColor ?? item.activeColor ?? lightColor ?? SKIN_ACCENT;
    // Ink that can actually be read on whatever the badge ended up painted
    // (issue #106, @MrMcFlyy): a white state colour used to take the theme's
    // white icon with it. undefined for a colour we cannot resolve — a
    // var()/color-mix()/gradient keeps the theme ink, exactly as before.
    // resolvePaletteColor first: a badge painted from the palette (issue #265)
    // stores a var(), which contrastText cannot read and would answer
    // undefined for — so moving a badge onto a named colour would quietly cost
    // it the ink it had as a literal hex.
    // Ink follows whatever the badge actually ends up painted — which since
    // issue #228 is the inactive colour when the device is off, not the active
    // one it was never going to wear.
    const badgeInk = contrastText(
      resolvePaletteColor(
        stateColor ?? (on ? activeColor : inactiveColor),
        this._config?.palette
      )
    );
    const rippleSize = item.rippleSize ?? DEFAULT_RIPPLE_SIZE;
    // Turned into the displayed frame (issue #280). The direction is a bearing
    // in the room — which way the sensor looks — and the overlay it lives in is
    // never rotated as a whole, so without this a rotated card aimed the cone
    // at a different wall than the plan does. The shutter mark's normal has
    // taken `rot` for the same reason since it existed.
    const bearing = rotatePlanAngle(item.rippleDirection ?? DEFAULT_RIPPLE_DIRECTION, rot);
    const rad = bearing * Math.PI / 180;
    const direction = this._displayDirection({ x: Math.sin(rad), y: -Math.cos(rad) }, c, rot);
    const rippleDirection = (Math.atan2(direction.x, -direction.y) * 180 / Math.PI + 360) % 360;
    const rippleWidth = item.rippleWidth ?? DEFAULT_RIPPLE_WIDTH;

    // Apply visibility hidden to keep the layout space intact for the label
    const hiddenStyle = isBadgeHidden ? "visibility: hidden; pointer-events: none;" : "";

    let visual: TemplateResult | typeof nothing = nothing;
    // A label-only device beside an empty badge footprint (issue #308).
    let spaceOnly = false;
    if (display === "ripple") {
      visual = html`<span style="${hiddenStyle}">
        ${renderRipple(on, rippleColor, rippleSize, rippleDirection, rippleWidth, 3, scale)}
      </span>`;
    } else if (display === "iconRipple") {
      visual = html`<div class="stack" style="${hiddenStyle}">
        ${renderRipple(on, rippleColor, rippleSize, rippleDirection, rippleWidth, 3, scale)}
        ${showIcon ? html`<div class="stack-icon">${this._renderBadge(item, rot, scale, renderHass)}</div>` : nothing}
      </div>`;
    } else if (showIcon) {
      visual = html`<span style="${hiddenStyle}">
        ${this._renderBadge(item, rot, scale, renderHass)}
      </span>`;
    } else if (labelText && (side !== "below" || position === "auto")) {
      // A label-only device with its label to one side keeps the badge's
      // footprint, empty (issue #308): "I would expect the label to keep its
      // position (and direction of growth), no matter if the badge is shown or
      // not". The side rules then hang it exactly where they would beside a
      // badge, which is also where the editor's ghost badge shows it. Below
      // stays in flow, centred on (x, y), as label-only devices always were.
      //
      // An auto one keeps the footprint on every side, `below` included, so
      // the card measures the same badge box whichever side it settles on;
      // its `below` label is then centred on that box (`.centred`), which is
      // exactly where an in-flow label-only label has always sat.
      spaceOnly = true;
      const box = overlayLength(cssNumber(item.size, DEFAULT_ITEM_SIZE), scale);
      visual = html`<span
        class="badge-space"
        aria-hidden="true"
        style="width:${box};height:${box};"
      ></span>`;
    }

    // Rotated frame: the overlay is HTML, so each anchor is remapped instead
    // of transformed — badges and labels stay upright at any rotation.
    // Keep ceiling-mounted badges visible at the wall cut, while preserving
    // their physical height in the configuration. Furniture may use a taller cut.
    const badgeHeight = Math.min(normalizeElevationFrom(item.elevation?.from) ?? 0, normalizeWallHeight(c.wallHeight));
    const { p, d } = this._display(followAt?.x ?? item.x, followAt?.y ?? item.y, c, rot, badgeHeight);
    // Only a device that answers is a button (issue #134) — the press effect,
    // the pointer cursor, the `button` role, the tab stop and the gesture
    // listeners all hang off this one fact.
    //
    // The semantics matter more than the cursor did. An inert device was
    // announced as "button" to a screen reader, sat in the tab order, and
    // replied to Enter with nothing: the same lie, told louder, to the people
    // least able to check it against what the plan looks like. Its label text
    // stays in the DOM either way, so nothing becomes unreadable — only the
    // false affordance goes.
    const interactive = itemIsInteractive(item);
    return html`
      <div
        class="item fp-item ${followAt ? "following" : ""} ${on ? "on" : "off"} ${offline ? "offline" : ""} ${stateColor
        ? "state-colored"
        : ""} ${inactiveColor ? "inactive-colored" : ""} ${interactive ? "interactive" : ""}"
        data-id=${cssIdent(item.id) ?? nothing}
        data-entity=${cssEntityId(item.entity) ?? nothing}
        data-kind=${cssIdent(item.kind) ?? nothing}
        data-label-auto=${autoKey ?? nothing}
        style="left:${(p.x / d.w) * 100}%; top:${(p.y / d.h) * 100}%;${stateColor
        ? `--fp-state:${stateColor};`
        : ""}${activeColor
          ? `--fp-active:${activeColor};`
          : ""}${inactiveColor
            ? `--fp-inactive:${inactiveColor};`
            : ""}${badgeInk ? `--fp-ink:${badgeInk};` : ""}"
        title=${this._label(item, renderHass)}
        role=${interactive ? "button" : nothing}
        tabindex=${interactive ? "0" : nothing}
        @action=${(ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>) =>
        this._handleItemAction(ev, item)}
        .actionHandler=${actionHandler({
          hasHold: hasAction(item.hold_action),
          hasDoubleClick: hasAction(item.double_tap_action),
          // Unbinds the gesture listeners outright, so keyboard activation
          // cannot reach an action that would do nothing.
          disabled: !interactive,
        })}
        @pointerdown=${interactive && pressEffectOf(c) === "ripple"
        ? (ev: PointerEvent) => this._startInk(ev)
        : nothing}
      >
        ${visual}
        ${interactive && pressEffectOf(c) === "ripple"
        ? html`<span class="press-ink" aria-hidden="true"></span>`
        : nothing}
        ${labelText
        ? html`<span
              class="label ${visual === nothing ? "inflow" : ""} label-${side} ${spaceOnly && side === "below" ? "centred" : ""}"
              style="font-size:${overlayLength(itemLabelSize(item.labelSize), scale)};${labelColor
            ? `color:${labelColor};`
            : ""}"
              >${labelText}</span
            >`
        : nothing}
      </div>
    `;
  }

  private _renderAreaLabel(
    a: Area,
    c: FloorplanCardConfig,
    rot: number,
    scale: OverlayScale
  ): TemplateResult | typeof nothing {
    if (!a.name || (a.showName ?? true) === false) return nothing;
    // main's label point (#302), mapped through the display frame so 3D puts
    // it where the projected room is.
    const centroid = areaLabelPoint(a.points);
    const { p, d } = this._display(centroid.x, centroid.y, c, rot);
    // Empty unless the size has something to say the stylesheet doesn't — see
    // areaLabelFontSize, which keeps card-mod's `.area-label` hook working.
    const fontSize = areaLabelFontSize(a.labelSize, scale);
    return html`
      <div
        class="area-label"
        style="left:${(p.x / d.w) * 100}%; top:${(p.y / d.h) * 100}%;${fontSize}"
      >
        ${a.name}
      </div>
    `;
  }

  private _renderText(
    t: FloorText,
    c: FloorplanCardConfig,
    rot: number,
    scale: OverlayScale
  ): TemplateResult {
    const { p, d } = this._display(t.x, t.y, c, rot);
    return html`
      <div
        class="text fp-text"
        data-id=${cssIdent(t.id) ?? nothing}
        style="left:${(p.x / d.w) * 100}%; top:${(p.y / d.h) * 100}%;
               font-size:${overlayLength(cssNumber(t.size, DEFAULT_TEXT_SIZE), scale)};
               color:${cssColorOr(t.color, SKIN_TEXT)};
               transform:translate(-50%,-50%) scale(var(--fp-inv-zoom,1)) rotate(${textOverlayAngle(cssNumber(t.angle, 0), rot)}deg);"
      >
        ${textLabel(this.hass, t)}
      </div>
    `;
  }

  private _defaultPanelMetricIcon(entityId?: string, renderHass?: RenderHass): string {
    if (!entityId) return "mdi:gauge";
    const st = renderHass?.states[entityId];
    const dc = st?.attributes?.device_class;
    if (dc === "temperature") return "mdi:thermometer";
    if (dc === "humidity") return "mdi:water-percent";
    if (dc === "power" || dc === "energy") return "mdi:flash";
    if (dc === "motion" || dc === "occupancy" || dc === "presence") return "mdi:motion-sensor";
    if (dc === "door" || dc === "window" || dc === "garage_door") return "mdi:window-closed";
    if (dc === "battery") return "mdi:battery";

    const domain = entityId.split(".")[0];
    if (domain === "climate") return "mdi:thermometer";
    if (domain === "light") return "mdi:lightbulb";
    if (domain === "switch") return "mdi:power";
    if (domain === "cover") return "mdi:window-closed";
    if (domain === "person") return "mdi:account";
    return "mdi:gauge";
  }

  private _isPanelVisible(
    panel: FloorInfoPanel,
    iso: boolean,
    zoomedArea: Area | undefined
  ): boolean {
    if (iso ? panel.showIn3D === false : panel.showIn2D === false) {
      return false;
    }
    if (panel.showOnlyWhenZoomed) {
      if (!zoomedArea) return false;
      if (panel.targetId && panel.targetId === zoomedArea.id) return true;
      return pointInPolygon(zoomedArea.points, panel.x, panel.y);
    }
    return true;
  }

  private _isRoofVisible(
    roof: Roof,
    zoomedArea: Area | undefined
  ): boolean {
    if (!zoomedArea) return true;
    if (roof.id === zoomedArea.id) return false;
    if (zoomedArea.points && zoomedArea.points.length >= 3) {
      const c = polygonCentroid(zoomedArea.points);
      if (c && pointInPolygon(roof.points, c.x, c.y)) return false;
    }
    return true;
  }

  private _isRoofPanel(panel: FloorInfoPanel, floor: Floor): boolean {
    if (panel.targetType === "roof") return true;
    if (panel.targetId && (floor.roofs ?? []).some((r) => r.id === panel.targetId)) return true;
    return false;
  }

  private _visibleFloorPanels(
    active: Floor,
    c: FloorplanCardConfig,
    iso: boolean,
    zoomedArea: Area | undefined,
    renderHass?: RenderHass
  ): Array<{ panel: FloorInfoPanel; floor: Floor; z: number }> {
    const result: Array<{ panel: FloorInfoPanel; floor: Floor; z: number }> = [];
    // Called on every render: a plan with no panels anywhere returns before
    // the floor and level lookups below. Read off the raw config, since
    // getFloors itself normalises every floor.
    const anyPanels = c.floors?.length
      ? c.floors.some((f) => floorPanels(f).length > 0)
      : (c.panels?.length ?? 0) > 0;
    if (!anyPanels) return result;

    const isOutside3D = !!(active.isOutdoor && iso);
    // Floors overview (see FloorplanCardConfig.overview): the same 3D stack
    // figures, but for an ordinary indoor plan. Roof panels from every storey
    // show on their own roof, so rooftop equipment keeps its readings.
    const isOverview3D = !!(c.overview === true && iso && !active.isOutdoor);

    // 1. Panels on the active floor
    for (const p of floorPanels(active)) {
      const isRoof = this._isRoofPanel(p, active);
      if (isRoof) {
        // A roof panel should not be visible in 2D or regular 3D rendering.
        // Show it only when we render outside 3D house rendering and that roof is visible.
        if (!isOutside3D) continue;
        const targetRoof = (active.roofs ?? []).find((rf) => rf.id === p.targetId) ??
          (active.roofs ?? []).find((rf) => pointInPolygon(rf.points, p.x, p.y));
        if (!targetRoof || !this._isRoofVisible(targetRoof, zoomedArea)) continue;
      }
      if (this._isPanelVisible(p, iso, zoomedArea)) {
        let z = 0;
        if (iso && isRoof) {
          const r = (active.roofs ?? []).find((rf) => rf.id === p.targetId) ??
            (active.roofs ?? []).find((rf) => pointInPolygon(rf.points, p.x, p.y));
          const baseWallHeight = normalizeWallHeight(c.wallHeight);
          z = baseWallHeight + (r?.height ?? 30) * 0.5;
        }
        result.push({ panel: p, floor: active, z });
      }
    }

    // 2. If active is outdoor and 3D view: include roof panels from stacked indoor floors!
    if (isOutside3D) {
      const floors = getFloors(c);
      const hassSource = renderHass ?? this.hass;
      const baseLevel = resolveFloorLevel(active, floors, hassSource);
      const indoorFloors = floors.filter((f) => !f.isOutdoor);
      const baseWallHeight = normalizeWallHeight(c.wallHeight);
      const outdoorWallHeight = baseWallHeight * OUTDOOR_WALL_HEIGHT_MULTIPLIER;

      for (const f of indoorFloors) {
        const lvl = resolveFloorLevel(f, floors, hassSource);
        const zOffset = (lvl - baseLevel) * outdoorWallHeight;

        for (const p of floorPanels(f)) {
          const isRoof = this._isRoofPanel(p, f);
          if (!isRoof) continue;
          const targetRoof = (f.roofs ?? []).find((rf) => rf.id === p.targetId) ??
            (f.roofs ?? []).find((rf) => pointInPolygon(rf.points, p.x, p.y));
          if (!targetRoof || !this._isRoofVisible(targetRoof, zoomedArea)) continue;

          if (this._isPanelVisible(p, iso, zoomedArea)) {
            const roofHeight = (targetRoof.height ?? 30) * OUTDOOR_WALL_HEIGHT_MULTIPLIER;
            const z = zOffset + outdoorWallHeight + roofHeight * 0.5;
            result.push({ panel: p, floor: f, z });
          }
        }
      }
    }

    // 3. Floors overview: roof panels from every storey, on their own roof.
    // Heights are relative to the active floor, because the overlay's shared
    // lift (`_overviewLift`) already raises everything to that storey.
    if (isOverview3D) {
      const baseWallHeight = normalizeWallHeight(c.wallHeight);
      const stack = overviewStack(getFloors(c), renderHass ?? this.hass, baseWallHeight);
      const activeLevel = stack.levels.find((l) => l.floor.id === active.id)?.level ?? 0;
      for (const entry of stack.levels) {
        for (const p of floorPanels(entry.floor)) {
          if (!this._isRoofPanel(p, entry.floor)) continue;
          const targetRoof =
            (entry.floor.roofs ?? []).find((rf) => rf.id === p.targetId) ??
            (entry.floor.roofs ?? []).find((rf) => pointInPolygon(rf.points, p.x, p.y));
          if (!targetRoof || !this._isRoofVisible(targetRoof, zoomedArea)) continue;
          if (!this._isPanelVisible(p, iso, zoomedArea)) continue;
          const roofHeight =
            targetRoof.height ?? defaultRoofHeight(targetRoof.type ?? "gable", baseWallHeight);
          result.push({
            panel: p,
            floor: entry.floor,
            z: (entry.level - activeLevel) * baseWallHeight + baseWallHeight + roofHeight * 0.5,
          });
        }
      }
    }

    return result;
  }

  private _renderPanelLeaderLines(
    list: Array<{ panel: FloorInfoPanel; floor: Floor; z: number }>
  ): TemplateResult {
    const withLines = list.filter((item) => item.panel.showLeaderLine !== false);
    if (!withLines.length) return svg`${nothing}`;

    return svg`
      <g class="fp-panel-leader-lines">
        ${withLines.map(({ panel: p, floor }) => {
      const anchor = resolvePanelAnchor(p, floor);
      if (!anchor) return nothing;
      const color = cssColor(p.color) ?? "var(--fp-panel-accent, var(--fp-skin-accent, var(--primary-color, #03a9f4)))";
      const d = computeLeaderLinePath(anchor, { x: p.x, y: p.y });
      return svg`
            <g class="fp-panel-leader" data-panel-id=${p.id}>
              <circle cx=${anchor.x} cy=${anchor.y} r="3.5" class="fp-panel-anchor-ring" fill=${color} stroke=${color} stroke-width="1.2" fill-opacity="0.25" />
              <circle cx=${anchor.x} cy=${anchor.y} r="1" class="fp-panel-anchor-dot" fill="#ffffff" />
              <path d=${d} class="fp-panel-leader-line" stroke=${color} stroke-width="1.4" fill="none" />
              <circle cx=${p.x} cy=${p.y} r="2.5" class="fp-panel-target-dot" fill=${color} />
            </g>
          `;
    })}
      </g>
    `;
  }

  private _renderIsoPanelLeaderLines(
    list: Array<{ panel: FloorInfoPanel; floor: Floor; z: number }>,
    c: FloorplanCardConfig,
    rot: number
  ): TemplateResult {
    const withLines = list.filter((item) => item.panel.showLeaderLine !== false);
    if (!withLines.length) return svg`${nothing}`;

    const frame = this._frame(c, rot);
    // The same storey lift the panel itself gets in `_display`, or the leader
    // line would connect a panel on its floor to an anchor at ground level.
    const lift = this._overviewLift(c);
    const map = (x: number, y: number) => rotatePlanPoint(x, y, c.width, c.height, rot);

    return svg`
      <g class="fp-panel-leader-lines fp-iso-leader-lines">
        ${withLines.map(({ panel: p, floor, z }) => {
      const anchor = resolvePanelAnchor(p, floor);
      if (!anchor) return nothing;
      const rAnchor = map(anchor.x, anchor.y);
      const rPanel = map(p.x, p.y);
      const pAnchor = projectPlanPoint(rAnchor.x, rAnchor.y, frame, z + lift);
      const pPanel = projectPlanPoint(rPanel.x, rPanel.y, frame, z + lift);
      const color = cssColor(p.color) ?? "var(--fp-panel-accent, var(--fp-skin-accent, var(--primary-color, #03a9f4)))";
      const d = computeLeaderLinePath(pAnchor, pPanel);
      return svg`
            <g class="fp-panel-leader" data-panel-id=${p.id}>
              <circle cx=${pAnchor.x} cy=${pAnchor.y} r="3.5" class="fp-panel-anchor-ring" fill=${color} stroke=${color} stroke-width="1.2" fill-opacity="0.25" />
              <circle cx=${pAnchor.x} cy=${pAnchor.y} r="1" class="fp-panel-anchor-dot" fill="#ffffff" />
              <path d=${d} class="fp-panel-leader-line" stroke=${color} stroke-width="1.4" fill="none" />
              <circle cx=${pPanel.x} cy=${pPanel.y} r="2.5" class="fp-panel-target-dot" fill=${color} />
            </g>
          `;
    })}
      </g>
    `;
  }

  private _renderInfoPanel(
    panel: FloorInfoPanel,
    panelFloor: Floor,
    c: FloorplanCardConfig,
    rot: number,
    _scale: OverlayScale,
    renderHass: RenderHass | undefined,
    z = 0
  ): TemplateResult {
    const { p, d } = this._display(panel.x, panel.y, c, rot, z);
    const accent = cssColor(panel.color);
    const style = panel.style ?? "card";
    const metrics = resolvePanelMetrics(panel, renderHass);
    // Both new presentation options keep their own limits: a share of the
    // plan rather than a pixel cap, and a reading size the owner can read.
    // Unset — the default — prints exactly as every panel always has.
    const maxWidth = panelMaxWidth(panel.maxWidth);
    const fontScale = panelFontSize(panel.fontSize) / DEFAULT_PANEL_FONT_SIZE;

    let targetArea: Area | undefined;
    if (panel.targetId) {
      targetArea = (panelFloor.areas ?? []).find((a) => a.id === panel.targetId);
      if (!targetArea) {
        const roof = (panelFloor.roofs ?? []).find((r) => r.id === panel.targetId);
        if (roof && roof.points && roof.points.length >= 3) {
          const rc = polygonCentroid(roof.points);
          if (rc) {
            targetArea = (panelFloor.areas ?? []).find((a) => pointInPolygon(a.points, rc.x, rc.y));
          }
        }
      }
      if (!targetArea && panel.targetType === "furniture") {
        const furn = (panelFloor.furniture ?? []).find((f) => f.id === panel.targetId);
        if (furn) {
          targetArea = (panelFloor.areas ?? []).find((a) => pointInPolygon(a.points, furn.x, furn.y));
        }
      }
    }
    if (!targetArea && panel.targetType === "area") {
      targetArea = nearestPanelArea(panel, panelFloor);
    }

    const showTitle =
      panel.showTitle !== false &&
      panel.title !== "" &&
      (panel.title as any) !== false;
    const title =
      panel.title !== undefined
        ? panel.title
        : (panel.targetType === "furniture" && panel.targetId
          ? panelFloor.furniture.find((f) => f.id === panel.targetId)?.type
          : undefined) ||
          targetArea?.name ||
          (panel.targetType === "roof" ? "Roof Telemetry" : undefined) ||
          "Telemetry";

    const tappable = !!targetArea;
    const onAction = tappable ? () => this._onAreaClick(targetArea!) : undefined;
    const onKeyDown = tappable
      ? (e: KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this._onAreaClick(targetArea!);
          }
        }
      : undefined;

    const showIcons = panel.showIcons !== false;
    const showLabels = panel.showLabels !== false;

    return html`
      <div
        class="fp-info-panel ${style} ${tappable ? "clickable" : ""}"
        data-panel-id=${panel.id}
        role=${tappable ? "button" : nothing}
        tabindex=${tappable ? "0" : nothing}
        style="left:${(p.x / d.w) * 100}%; top:${(p.y / d.h) * 100}%;${maxWidth ? `max-width:${maxWidth}%;` : ""
      }${fontScale !== 1 ? `--fp-panel-font-scale:${fontScale};` : ""}${accent ? `--fp-panel-accent:${accent};` : ""
      }"
        @click=${onAction ?? nothing}
        @keydown=${onKeyDown ?? nothing}
      >
        ${showTitle
          ? html`
            <div class="fp-panel-header">
              <span class="fp-panel-title" title=${title}>${title}</span>
              <span class="fp-panel-status-dot"></span>
            </div>`
          : nothing}
        <div class="fp-panel-metrics">
          ${metrics.length
        ? metrics.map((m) => {
            const mShowIcon = showIcons && m.showIcon !== false;
            const mIcon = mShowIcon ? (m.icon || this._defaultPanelMetricIcon(m.entity, renderHass)) : undefined;
            const mShowLabel = showLabels && Boolean(m.label);
            const hasLeft = Boolean(mIcon || mShowLabel);
            return html`
              <div class="fp-panel-metric-row ${!hasLeft ? "value-only" : ""}">
                ${hasLeft
                  ? html`
                    <span class="fp-panel-metric-left">
                      ${mIcon ? html`<ha-icon icon=${mIcon}></ha-icon>` : nothing}
                      ${mShowLabel ? html`<span class="fp-panel-metric-label" title=${m.label}>${m.label}</span>` : nothing}
                    </span>`
                  : nothing}
                <span class="fp-panel-metric-value ${m.unavailable ? "unavailable" : ""}">
                  ${m.value}${m.unit ? html`<span class="fp-panel-metric-unit">${m.unit}</span>` : nothing}
                </span>
              </div>
            `;
          })
        : html`<span style="font-size:10px;opacity:0.6;">No metrics</span>`}
        </div>
      </div>
    `;
  }

  protected render(): TemplateResult {
    if (!this._config) return html`${nothing}`;
    const c = this._displayConfig();
    const lineArt = c.appearance === "line-art";
    const replayState = this._replayController.getRenderState();
    const renderHass = buildRenderHass(this.hass, this._renderEntities, this._replayController.historyService(), replayState.enabled, replayState.currentTime);
    const floors = getFloors(c);
    const active = this._activeFloor(c);
    const bgImage = floorImage(active, hassDarkMode(this.hass));
    // Whole-plan display rotation (issue #33): the SVG rotates via one group
    // transform below; the HTML overlay remaps per point in _renderItem /
    // _renderText. Both must use the same mapping (rotatePlanPoint).
    const baseRotation = resolvePlanRotation(c, this._portrait);
    const targetRotation = (((baseRotation + this._rotation.target) % 360) + 360) % 360;
    const rot = baseRotation + this._rotation.value;
    const frame = this._frame(c, rot, active, renderHass);
    // WebGL 3D (`renderer: "webgl"`): the canvas is the plan box itself, so
    // the box keeps the plan's own ratio instead of the isometric canvas's.
    const webgl = this._webglOn;
    const loading = this._loading || (webgl && !this._webgl);
    const dims = webgl ? { w: c.width, h: c.height } : projectedCanvasSize(frame);
    // An orbit frame only moves the camera. Rebuilding the scene for every
    // pointer move is what made the view feel slow: it is the same picture
    // from another angle, so the prisms are kept and only the camera changes.
    if (!webgl) this._webglScene = undefined;
    else if (!(this._orbitOnly && this._webglScene)) this._webglScene = this._webglSceneFor(c, active, renderHass);
    this._orbitOnly = false;
    const rotTransform = planRotationTransform(c.width, c.height, rot);
    // The isometric view (issue #261): one more transform outside the
    // rotation, and the walls and furniture stand up in a layer of their own
    // instead of being drawn flat. The sun dimming has to reach the tops of
    // the walls too, which lie `wallHeight` outside the plan rectangle.
    const iso = frame.projection === "iso";
    this._autoLabelsMeasurable = !iso && !this._rotation.running;
    this._autoLabelSig = [];
    // Whether anything actually stands. At zero height the isometric floor
    // keeps the flat plan's own walls, furniture and opening symbols, and the
    // standing layer is skipped outright rather than drawn with no height.
    const standing = iso && frame.wallHeight > 0;
    // Top-hinged flat symbols change shape, so CSS transforms cannot animate
    // them. Share the standing panels' clock, including replay/reduced motion.
    this._openingTween.setDuration(
      !replayState.enabled && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? OPENING_TWEEN_MS : 0
    );
    const projTransform = planProjectionTransform(frame);
    const dimPad = WALL_THICKNESS + (iso ? frame.wallHeight : 0);
    const effHass = this.hass && renderHass ? { ...this.hass, states: { ...this.hass.states, ...renderHass.states } } : (this.hass ?? (renderHass as unknown as HomeAssistant));
    const visibleFurniture = active.furniture.filter((f) => isFurnitureVisible(f, effHass));
    // One furniture glyph, flat. Drawn on the floor on the flat plan and on
    // top of its block under the isometric view — the same drawing either way.
    // Awnings and curtains at their cover's position (issue #196); every other
    // piece passes through untouched.
    // A center-closing curtain is two halves; it keeps one action, with its
    // icon on the left half so it never sits over the gap once both gather.
    const pieces = visibleFurniture.map((f) =>
      shownPieces(f, f.entity ? renderHass?.states[f.entity] : undefined, symbolCatalog(c.symbols))
    );
    const furniture = pieces.flat();
    const actionFurniture = pieces.map((p, i) => (p.length === 1
      ? p[0]!
      : { ...visibleFurniture[i]!, x: p[0]!.x, y: p[0]!.y }));
    // With its icon hidden (#362), each half of a centre curtain takes the tap.
    const drawFurniture = (f: Furniture): SVGTemplateResult => this._furnitureHit(f, renderFurniture(
      f,
      furnitureColor(f, f.entity ? renderHass?.states[f.entity]?.state : undefined) ?? (lineArt ? LINE_INK : undefined),
      symbolCatalog(c.symbols)
    ), c, floors, active.id);
    // The block's colour: what the glyph is drawn in, through the same allowlist.
    const furnitureTone = (f: Furniture): string =>
      furnitureColor(f, f.entity ? renderHass?.states[f.entity]?.state : undefined) ??
      cssColor(f.color) ??
      FURNITURE_COLOR;
    // Overlay sizing mode. --fp-plan-w is the canvas width *as displayed*, so a
    // rotated plan divides by the dimension 100cqw actually measures.
    const scale = normalizeOverlayScale(c.overlayScale);
    const minW = scale === "plan" ? normalizeOverlayMinWidth(c.overlayMinWidth) : undefined;
    // Follow the real sun (issue #113). Elevation comes from the HA instance,
    // so every viewer sees the same picture regardless of their own timezone.
    const sunLevel = c.sunDimming
      ? sunBrightness(
        renderHass?.states["sun.sun"]?.attributes?.elevation,
        cssNumber(c.sunBrightnessMin, DEFAULT_SUN_MIN),
        cssNumber(c.sunBrightnessMax, DEFAULT_SUN_MAX)
      )
      : DEFAULT_SUN_MAX;
    // Dead spaces (issue #88). Derived from the walls and openings, never
    // stored — and memoized on those two arrays, because this runs on every
    // hass update the card takes and the walls have moved on none of them.
    // Generated room walls (the sideWalls of every rectangle area): each drawn
    // side adds a wall — or a divider, which blocks nothing and draws as its
    // dashed self. They join the drawn walls for rendering, but only the
    let matchingIndoorFloors = active.isOutdoor && active.haFloor
      ? getFloors(c).filter((f) => !f.isOutdoor && f.haFloor !== undefined && String(f.haFloor) === String(active.haFloor))
      : [];
    if (active.isOutdoor && matchingIndoorFloors.length === 0) {
      const indoor = getFloors(c).filter((f) => !f.isOutdoor);
      const ground = indoor.find((f) => resolveFloorLevel(f, getFloors(c), renderHass) === 0) ?? indoor[0];
      matchingIndoorFloors = ground ? [ground] : [];
    }
    const indoorWalls = matchingIndoorFloors.flatMap((f) => f.walls);
    const indoorOpenings = matchingIndoorFloors.flatMap((f) => f.openings);
    const ownWalls = active.isOutdoor
      ? active.walls.filter((w) => !indoorWalls.some((iw) => isSameWallSegment(w, iw)))
      : active.walls;

    const effectiveOpenings = active.isOutdoor
      ? [...active.openings.filter((o) => !indoorOpenings.some((io) => io.id === o.id)), ...indoorOpenings]
      : [...active.openings, ...indoorOpenings];

    if (!standing && !effectiveOpenings.some((o) => openingMotion(o) === "awning")) {
      this._openingTween.stop();
    }

    const generatedRoomWalls = active.areas.flatMap((a) => rectAreaSideWalls(a.id, a.points, a.sideWalls ?? {}));
    const roomWallSegments = [...ownWalls, ...indoorWalls, ...generatedRoomWalls];
    // In 3D a divider stays a line on the floor: it marks where one room ends,
    // not a wall, so it is the one segment that does not stand up.
    const standingWallSegments = standing ? roomWallSegments.filter((w) => !w.divider) : [];
    const flatWallSegments = standing ? roomWallSegments.filter((w) => w.divider) : [];
    const blockingWallSegments = wallsThatBlock(
      generatedRoomWalls.some((w) => w.divider)
        ? roomWallSegments.filter((w) => !w.divider)
        : roomWallSegments
    );
    const deadSpaceRings = c.showDeadSpaces
      ? deadSpacesCached(blockingWallSegments, effectiveOpenings)
      : [];
    // Automatic room tints: the resting fill of every uncoloured room, aligned
    // with active.areas. All undefined unless `roomTints: auto`, and never in
    // line art, which paints every room white.
    const roomTints = roomTintPaints(
      active.areas,
      lineArt ? "off" : roomTintsOf(c),
      roomTintScheme(this.hass, c.skin)
    );
    // Walls as light meets them (issue #143): open doors and windows are holes,
    // exactly as the plan draws them. Computed once here rather than inside
    // each pool — every lamp sweeps the same walls, and the sun-dimming
    // clearing has to agree with the pool it is cut from.
    //
    // Only when something actually casts light. A plan with no lit pools and
    // no sun dimming never reads these walls, and this is on the path of every
    // state change the card takes.
    const castsLight = c.sunDimming || active.items.some((it) => it.glow);
    const lightWalls = castsLight
      ? wallsLightPassesThrough(blockingWallSegments, effectiveOpenings, (o) =>
        // Both leaves, and the travel each style actually has (issue #145):
        // asking `entity` alone left a door whose *second* panel was open
        // still blocking light outright. Glass admits it whole regardless
        // of sash — a closed window is not a hole, but light still gets
        // through it. A shutter rolled down overrides that, same as it
        // does for sunlight.
        glowClearSpan(
          o,
          this._openingLightAmount(o, renderHass),
          this._openingSecond(o, renderHass)?.amount,
          o.shutterEntity ? shutterAmount(renderHass?.states[o.shutterEntity], o.shutterInvert) : undefined
        )
      )
      : blockingWallSegments;
    // What each opening lets through, for every light that comes in by them —
    // the sun, and after dark the moon.
    const openingLight: Pick<SunlightOptions, "openAmount" | "shutterOpen" | "drop" | "railings"> = {
      // The gap each style actually clears, both leaves included — the same
      // reading the lamps get above, and for the same reason (#145): `entity`
      // alone leaves a door whose *second* panel is open reading as shut, and
      // a converging pair reading as twice as clear as it draws. Glazing and
      // shutters are applied on top of this, inside openingSunFraction.
      openAmount: (o) =>
        openingClearFraction(
          o,
          this._openingLightAmount(o, renderHass),
          this._openingSecond(o, renderHass)?.amount
        ),
      // A shutter that is all the way down stops the light, as one does.
      // Undefined where none is bound, so an opening without a shutter is
      // judged on itself alone.
      shutterOpen: (o) =>
        o.shutterEntity
          ? shutterAmount(renderHass?.states[o.shutterEntity], o.shutterInvert)
          : undefined,
      // How far a skylight's patch slides from the roof light before it
      // lands. Handed on raw: it is a fraction of the reach, which already
      // carries the light's height, so scaling it here would apply 1/tan
      // twice and pin every patch under its own skylight at noon. Bounded at
      // the sink, in skylightDropFraction.
      drop: c.skylightDrop,
      // Where the light comes in over a balcony's edge rather than through
      // an opening. Kept out of blockingWallSegments, so passed on their own.
      railings: roomWallSegments.filter((w) => isRailing(w) && !w.divider),
    };
    // The moon (issue #201), where it is at the moment being drawn: the
    // replayed one during replay, so a replayed night shows that night's moon.
    // Home Assistant has no entity for its position, so it comes from the
    // instance's own latitude and longitude. The replay clock counts seconds;
    // the moon counts milliseconds, as Date.now() does.
    const moon = moonlightOn(c)
      ? moonlightOf(
        { north: c.north, sectionFacing: sectionFacingOf(active) },
        replayState.enabled ? replayState.currentTime * 1000 : Date.now(),
        this.hass?.config,
        renderHass?.states["sun.sun"]?.attributes?.elevation,
        cloudCover(cloudCoverEntityOf(c), renderHass)
      )
      : undefined;
    // Drawn twice: once in colour under the walls, where the sun's light
    // goes, and once in black into the sun-dim mask below, where it holds
    // the night back the way a lamp's pool does.
    const moonLayer = (id: string, light: string) => {
      if (!moon) return nothing;
      const opts = {
        ...openingLight,
        dir: moon.dir,
        strength: moon.strength,
        // Shortened as the moon climbs, exactly as the sun's is.
        // A section has the height in the angle already (issue #414).
        reach:
          cssNumber(c.sunReach, SUN_REACH) *
          (sectionFacingOf(active) === undefined ? sunReachScale(moon.altitude) : 1),
        light,
        // The night is the shade; a second one would darken it twice.
        shade: null,
      };
      return active.isOutdoor
        ? renderOutdoorSunlight(blockingWallSegments, c.width, c.height, id, opts)
        : renderSunlight(blockingWallSegments, effectiveOpenings, c.width, c.height, id, opts);
    };
    // Lit rooms hold back the night (issue #113): without this the flat dim
    // multiplies the lit-vs-unlit contrast too, and a lamp ends up *less*
    // visible after dark than at noon.
    const sunDimMaskId = `${this._glowIdBase}-sundim`;
    const sunDimMask = c.sunDimming
      ? renderSunDimMask(
        active.items,
        renderHass?.states,
        c.width,
        c.height,
        sunDimMaskId,
        lightWalls,
        moonLayer(`${this._wallMaskId}-moondim`, "#000")
      )
      : nothing;
    // Zoom-to-room (tap an area). Both the SVG and the HTML overlay live
    // inside one transformed wrapper below, so the two layers — positioned
    // completely differently (a group transform vs. per-point left/top%) —
    // reframe identically instead of drifting apart under zoom.
    // Stepping the zoom from room to room (issue #261). Ordered here so the
    // controls, the arrow keys and the dwell all walk the same rooms.
    const roomFocus = normalizeRoomFocus(c.roomFocus);
    const focusRooms = focusOrder(active.areas, roomFocus);
    const zoomedArea = (active.isOutdoor ? floors.flatMap((f) => f.areas) : active.areas)?.find(
      (a) => a.id === this._zoomedAreaId
    );
    const visiblePanels = this._visibleFloorPanels(active, c, iso, zoomedArea, renderHass);
    const roomZoom = zoomedArea
      ? areaZoomTransform(
        zoomedArea.points,
        c.width,
        c.height,
        rot,
        undefined,
        undefined,
        // A room may say how close to go; without one the fit decides,
        // exactly as it always has (issue #222).
        resolveAreaZoom(zoomedArea),
        frame
      )
      : IDENTITY_ZOOM;
    // A free zoom (issue #446) replaces the room's framing while it lasts;
    // everything below — the wrapper, the overlay's counter-scale, the
    // zoom-out button — reads this one value either way.
    const zoomControls = c.zoomControls === true;
    // Navigation: `navigation3d` in the standing view, `navigation2d` in the
    // flat one. Both reach the same view machinery; the difference is only
    // which gestures it gets — a drag turns the house in 3D and moves the
    // picture in 2D. A card with both on navigates whichever view is up.
    const navigates3d = c.navigation3d === true && iso;
    const navigates2d = c.navigation2d === true && !iso;
    const navigates = navigates3d || navigates2d;
    const navigable = zoomControls || navigates || webgl;
    // The WebGL camera owns the view: a CSS transform on top of it would move
    // the canvas and the overlay twice. Room zoom therefore does not apply
    // there (see docs/webgl-3d.md).
    // Devices that follow a room (FloorItem.follow): where each one is now.
    const follow = followPositions(active.items, active.areas, renderHass);
    const zoom = webgl ? IDENTITY_ZOOM : navigable && this._viewZoom ? this._viewZoom : roomZoom;
    this._shownZoom = zoom;
    const pannable = navigable && !isWholePlan(zoom);
    const freeKey = zoom === this._viewZoom ? `|${zoom.scale},${zoom.txPercent},${zoom.tyPercent}` : "";
    this._autoLayoutBase = `${this._configSerial}|${active.id}|${rot}|${scale}|${this._zoomedAreaId ?? ""}${freeKey}`;
    // Chrome drawn inside the plan rather than above it (issue #152). The
    // flag is what the floor buttons follow; the chip needs a title as well,
    // and a compact card with no title has nothing to draw there.
    const compact = c.compactHeader === true;
    const compactTitle = compact && !!c.title;
    // The title row: the card's own title on the left and the floor buttons on
    // the right. A switcher the author placed on the plan (x/y) stays there.
    const switcherShown = floors.length > 1 || floors.some((f) => floorSummaryShown(f, c.floorSummary));
    const placedSwitcher = !!floorSwitcherAnchor(c);
    const headerSwitcher = switcherShown && !placedSwitcher;
    const showTitleRow = !!c.title || headerSwitcher;
    return html`
      <!-- The skin (issue #122) rides on the card rather than on .plan, so the
           floor switcher and the card's own background follow it too — a Tron
           plan floating on a white card would read as a bug. Every token the
           card draws with is declared on :host, so this only ever overrides. -->
      <!-- No skin style here: the palette comes from data-skin on the host, so
           a card-mod rule on this element still wins (issue #155). -->
      <!-- The title row is ours: ha-card's header lives inside its shadow root,
           so the floor buttons could never share its line. The card draws the
           title on the left and the unplaced floor switcher on the right, then
           its own controls row, then the drawing. compactHeader still moves
           the title into the stage as a chip (issue #152). -->
      <!-- The palette (issue #265) rides here, above everything that could
           name one of its colours — the floor switcher and the card background
           as well as the plan. Inline rather than on :host like the skin
           tokens, because unlike a skin it is per-config data and there is no
           fixed set of rules to write ahead of time. It declares only
           --fp-color-* names, so a card-mod rule on this element still owns
           every --fp-skin-* token exactly as issue #155 left it. -->
      <ha-card
        .header=${nothing}
        style=${paletteStyle(c.palette) || nothing}
        @pointerdown=${this._onCardActivity}
        @keydown=${this._onCardActivity}
      >
        <div class="card-shell ${this._replayController.isHistoryVisible() ? "replay-visible" : ""}">
          ${this._config.historyReplay?.enabled ? this._renderReplayPanel() : nothing}
          <div class="card-content">
          ${showTitleRow ? html`
            <div class="card-top">
              ${compactTitle
        ? html`<div class="plan-title" title=${c.title}>${c.title}</div>`
        : c.title
          ? html`<h1 class="card-title" title=${c.title}>${c.title}</h1>`
          : nothing}
              ${headerSwitcher ? this._renderFloorSwitcher(floors, active, c, rot, renderHass, "header") : nothing}
            </div>` : nothing}
          ${c.showViewControls ? renderViewControls({
          view: iso ? "3d" : "2d", appearance: normalizeAppearance(c.appearance), rotation: targetRotation,
          canReset: !!(this._viewOverride || this._appearanceOverride || this._rotation.target || this._rotation.running || this._zoomedAreaId || this._viewZoom),
          exportEnabled: !!c.showExport,
          zoom: navigable ? {
            inDisabled: zoom.scale >= MAX_PLAN_ZOOM,
            outDisabled: webgl ? false : isWholePlan(zoom),
            step: (direction) => this._zoomStep(direction),
          } : undefined,
          setView: (view) => { this._rotation.finish(); this._viewOverride = view === (normalizeProjection(this._config!.view ?? this._config!.projection) === "iso" ? "3d" : "2d") ? undefined : view; },
          setAppearance: (appearance) => { this._appearanceOverride = appearance === normalizeAppearance(this._config!.appearance) ? undefined : appearance; },
          rotate: (step) => {
            this._rotation.turn(step, iso && this.isConnected && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
            this._scheduleRemember();
          },
          reset: () => this._resetView(),
          download: () => downloadLineArtSvg(c, active, targetRotation, effHass),
        }) : c.showExport ? html`<div class="export-bar">
          <button type="button" title=${`Download line art of ${active.name} as SVG`}
            @click=${() => downloadLineArtSvg(c, active, targetRotation, effHass)}>Export SVG</button>
        </div>` : nothing}
          <div
            class="stage press-${pressEffectOf(c)} offline-${offlineStyleOf(c)} ${webgl ? "webgl-stage" : ""} ${iso ? "iso-stage" : ""}"
            style="--fp-stage-ratio: ${dims.w} / ${dims.h};"
          >
          ${loading
        ? html`<div class="plan-loading" role="status" aria-label="Loading floor plan"><span class="plan-loading-bar"></span></div>`
        : nothing}
          <!-- The plan box: exactly the canvas ratio, fitted inside whatever
               height the card was actually given, and centred there (closes
               #115). Sized off the container's height so it shrinks when the
               height is the binding axis — clamping a full-width box with
               max-height instead would break the ratio rather than the box.

               The stage carries the same aspect-ratio so it still has a
               definite height in a content-sized (masonry) card; without it,
               size containment leaves 100cqh with nothing to resolve against
               and the plan collapses to nothing. -->
          <div
            class="plan ${scale === "plan" ? "scale-plan" : ""} ${lineArt ? "line-art" : ""} ${this._rotation.running ? "rotating" : ""} ${pannable ? "pannable" : ""} ${zoomControls ? "pinchable" : ""} ${navigates3d ? "nav3d" : ""} ${navigates2d ? "nav2d" : ""} ${webgl ? "webgl" : ""} ${this._panning ? "panning" : ""} ${loading ? "loading" : ""}"
            tabindex=${focusRooms.length > 1 || navigable ? "0" : nothing}
            role=${focusRooms.length > 1 || navigable ? "group" : nothing}
            aria-label=${focusRooms.length > 1
        ? "Floor plan. Use the arrow keys to move between rooms, Escape to see the whole plan."
        : navigable
          ? webgl
            ? "Floor plan. Plus and minus zoom, drag to turn and tilt, right-drag or use two fingers to move, pinch or use the wheel to zoom, Escape to reset the view."
            : navigates3d
              ? "Floor plan. Plus and minus zoom, drag to turn, right-drag or use two fingers to move around, Escape to see the whole plan."
              : "Floor plan. Plus and minus zoom, drag or use two fingers to move around, Escape to see the whole plan."
          : nothing}
            @keydown=${focusRooms.length > 1 ? this._onPlanKey : navigable ? this._onZoomKey : nothing}
            @pointerdown=${webgl ? this._onOrbitDown : navigable ? this._onPanDown : nothing}
            @pointermove=${webgl ? this._onOrbitMove : navigable ? this._onPanMove : nothing}
            @pointerup=${webgl ? this._onOrbitEnd : navigable ? this._onPanEnd : nothing}
            @pointercancel=${webgl ? this._onOrbitEnd : navigable ? this._onPanEnd : nothing}
            @click=${navigable ? this._onPanClick : nothing}
            @dragstart=${navigable ? this._onPlanDragStart : nothing}
            @contextmenu=${webgl || navigates ? this._onPlanContextMenu : nothing}
            @wheel=${webgl ? this._onOrbitWheel : navigable ? this._onPlanWheel : nothing}
            @gesturestart=${webgl ? this._onOrbitGestureStart : navigates ? this._onGestureStart : nothing}
            @gesturechange=${webgl ? this._onOrbitGestureChange : navigates ? this._onGestureChange : nothing}
            @gestureend=${webgl ? this._onOrbitGestureEnd : navigates ? this._onGestureEnd : nothing}
            style="aspect-ratio: ${webgl ? "auto" : `${dims.w} / ${dims.h}`};
                   width: ${webgl ? "100%" : `min(100%, calc(100cqh * ${dims.w} / ${dims.h}))`};
                   height: ${webgl ? "100%" : "auto"};
                   --fp-plan-w: ${dims.w};
                   --fp-plan-h: ${dims.h};
                   --fp-wall-opacity: ${lineArt ? 1 : normalizeWallOpacity(c.wallOpacity)};
                   ${minW === undefined ? "" : `--fp-min-w: ${minW}px;`}
                   background:${lineArt ? "#fff" : cssColorOr(c.background, SKIN_PAPER)};"
          >
          <!-- preserveAspectRatio="none" is correct here, and it took a wrong
               fix to see why. Fitting the plan into a card that is the wrong
               shape for it is .plan's job, not this line's (#115): .plan
               carries the canvas ratio, so the SVG's box always matches its
               viewBox, and "none" and "meet" are equivalent while that holds.

               "none" is still the deliberate choice, because it is the one
               that fails safely. The .items overlay is HTML, positioned with
               raw left/top percentages of .plan, and it does not letterbox. So
               if anything ever overrides .plan's ratio (card-mod, a grid row
               count), "meet" letterboxes the SVG away from the overlay and
               every icon drifts off the wall it was placed on, while "none"
               stretches both layers identically: distorted, but aligned. -->
          <!-- Zoom-to-room (tap an area). One wrapper around both the SVG and
               the HTML overlay so a CSS transform here reframes both layers
               identically — see areaZoomTransform. Wraps the keyed() skin
               block below rather than sitting inside it, so a skin change
               (which rebuilds that subtree) never disturbs this transform. -->
          <div
            class="plan-zoom"
            @transitionend=${this._onZoomSettled}
            style="transform: translate(${zoom.txPercent}%, ${zoom.tyPercent}%) scale(${zoom.scale});"
          >
          <!-- WebGL 3D: the canvas the layer draws into. It covers the plan
               box and takes no pointer events, so every badge, label and
               device above it keeps its own taps; the gestures live on the
               plan element itself. -->
          ${webgl ? html`<canvas class="webgl-3d" aria-hidden="true"></canvas>` : nothing}
          <!-- Keyed on the skin (issue #122). A skin changes custom properties on
               an ancestor, and Chromium does not repaint an SVG element whose
               colour comes from a var() inside a presentation attribute or an
               inline style unless something else about it changes — Lit writes
               the same attribute string either way, so switching skins left
               every door, window and room fill painted in the previous skin's
               colours while the computed values were already correct. Keying
               rebuilds the subtree instead, which repaints by construction.
               Only on a skin change; ordinary state updates are untouched.

               Recolouring a palette entry (issue #265) is the same change seen
               from the other end — a custom property moving under a var() in a
               presentation attribute — so it is in this key too. -->
          <!-- WebGL 3D draws the plan itself, so the SVG is not built at all:
               it used to be built and hidden, which cost a full plan render on
               every orbit frame. The canvas is the picture. -->
          ${webgl ? nothing : keyed(
          `${c.skin ?? ""}|${paletteKey(c.palette)}|${c.appearance}`,
          svg`<svg viewBox="0 0 ${dims.w} ${dims.h}" preserveAspectRatio="none">
            <g transform=${projTransform || nothing}>
            <g transform=${rotTransform || nothing}>
            ${bgImage
              ? svg`<image class="fp-floor-image" href=${bgImage.href} x="0" y="0" width=${c.width} height=${c.height}
                          preserveAspectRatio=${imageFitRatio(active.imageFit)}
                          opacity=${active.imageOpacity ?? 1}
                          style=${bgImage.filter ? `filter: ${bgImage.filter}` : nothing} />`
              : nothing}
            ${(() => {
              // Rendered light over the floor image (Floor.lightLayers): each
              // picture is added (plus-lighter) at its lamp's brightness and
              // colour, or the sun's — see light-layers.ts.
              const skyNow = { time: replayState.enabled ? replayState.currentTime * 1000 : Date.now(), location: this.hass?.config };
              // Without plus-lighter (older WebViews) a mostly-black layer
              // would cover the plan: skip the layers rather than fail dark.
              if (!PLUS_LIGHTER) return nothing;
              const paints = lightLayerPaints(active, c, renderHass, skyNow);
              if (!paints.length) return nothing;
              return svg`<g class="fp-light-layers">
                ${paints.map((p, i) => {
                  const fid = `${this._wallMaskId}-ll-${i}`;
                  return svg`<filter id=${fid} color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=${gainMatrix(p.gain)} /></filter>
                    <image class="fp-light-layer ${motionClass(p)}" href=${p.href} x="0" y="0" width=${c.width} height=${c.height}
                      preserveAspectRatio=${imageFitRatio(active.imageFit)}
                      filter=${`url(#${fid})`} style="mix-blend-mode: plus-lighter" />`;
                })}
              </g>`;
            })()}
            ${(() => {
              // Things that come and go (Floor.overlays): the cut-out with its
              // own light added on top, clipped to the cut-out's alpha, so a
              // car is lit like the driveway around it — see light-layers.ts.
              const ovs = overlayPaints(active, c, renderHass, { time: replayState.enabled ? replayState.currentTime * 1000 : Date.now(), location: this.hass?.config });
              if (!ovs.length) return nothing;
              // Fade (OVERLAY_FADE_MS): an overlay is drawn while shown, and
              // for the fade after it goes (with its light, so it fades out
              // lit). One that never showed is not in the page at all, so it
              // is not downloaded; it fades in through @starting-style. This
              // only reads the bookkeeping; updated() keeps it.
              const now = Date.now();
              const keys = ovs.map((o, k) => `${active.id}|${k}|${o.href}`);
              this._overlayFrame = ovs.map((o, k) => ({ key: keys[k], shown: o.shown }));
              const fading = ovs.map((o, k) => {
                if (o.shown) return false;
                if (this._overlayShown.has(keys[k])) return true; // just went: updated() starts its clock
                const at = this._overlayHiddenAt.get(keys[k]);
                return at !== undefined && now - at < OVERLAY_FADE_MS;
              });
              if (!ovs.some((o, k) => o.shown || fading[k])) return nothing;
              const fit = imageFitRatio(active.imageFit);
              return svg`<g class="fp-overlays">
                ${ovs.map((o, k) => {
                  if (!o.shown && !fading[k]) return nothing;
                  const mid = `${this._wallMaskId}-ov-${k}`;
                  return svg`<mask id=${mid} maskUnits="userSpaceOnUse" x="0" y="0" width=${c.width} height=${c.height} style="mask-type: alpha">
                      <image href=${o.href} x="0" y="0" width=${c.width} height=${c.height} preserveAspectRatio=${fit} />
                    </mask>
                    <g class="fp-overlay ${o.shown ? "shown" : ""}" mask=${`url(#${mid})`} style="isolation: isolate">
                      <image href=${o.href} x="0" y="0" width=${c.width} height=${c.height} preserveAspectRatio=${fit} />
                      ${(PLUS_LIGHTER ? o.paints : []).map((p, i) => {
                        const fid = `${mid}-ll-${i}`;
                        return svg`<filter id=${fid} color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=${gainMatrix(p.gain)} /></filter>
                          <image class=${motionClass(p)} href=${p.href} x="0" y="0" width=${c.width} height=${c.height} preserveAspectRatio=${fit}
                            filter=${`url(#${fid})`} style="mix-blend-mode: plus-lighter" />`;
                      })}
                    </g>`;
                })}
              </g>`;
            })()}
            ${active.areas?.map((a, areaIndex) => {
                // Rooms answer gestures now (issue #181). The hit target is
                // unconditional, as it always was — every room zooms — so only
                // the role and the tab stop are earned by having an action.
                const acts = areaHasActions(a);
                return svg`<g class="area-tap-target"
                    role=${acts ? "button" : nothing}
                    tabindex=${acts ? "0" : nothing}
                    @action=${(ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>) =>
                    this._onAreaAction(ev, a)}
                    .actionHandler=${actionHandler(this._areaGestures(a))}>
                  ${renderArea(lineArt ? {
                      ...a, color: "#fff", opacity: 1,
                      activeOpacity: a.activeOpacity ?? a.opacity ?? 0.25
                    } : a,
                      areaColor(a, a.entity ? renderHass?.states[a.entity]?.state : undefined),
                      roomTints[areaIndex])}
                </g>`;
              })}
            <!-- Diffuse sky light (PR #204). Reads its opening travel, shutter
                 state and sun elevation through the same replay-aware state
                 source as every other light layer, so a replayed plan shows the
                 daylight of the moment being replayed rather than of now. -->
            ${active.isOutdoor ? nothing : renderAmbientDaylightLayer(
                active,
                c,
                renderHass,
                `${this._wallMaskId}-ambient`,
                {
                  amount: (o) => this._openingLightAmount(o, renderHass),
                  secondAmount: (o) => this._openingSecond(o, renderHass)?.amount,
                }
              )}
            <!-- Dead spaces (issue #88): the regions the walls seal off that no
                 door or window reaches, hatched. Above the room fills, so a
                 region someone has also drawn an area over still reads as
                 unreachable; below everything else, because it describes the
                 floor rather than anything standing on it. -->
            ${deadSpaceRings.length
              ? svg`${renderDeadSpaceHatch(`${this._wallMaskId}-dead`)}
                    ${deadSpaceRings.map((ring) =>
                renderDeadSpace(ring, `${this._wallMaskId}-dead`)
              )}`
              : nothing}
            <!-- Light pools (issue #6). Above the room fills but below the
                 furniture and walls, so light reads as cast onto the floor
                 rather than painted over the plan. Isolated as one layer: the
                 pools screen-blend with each other (two lamps brighten where
                 they meet) without screening against the plan beneath, which
                 would wash out on a light theme. -->
            ${renderGlowMask(
                furniture, c.width, c.height,
                `${this._glowIdBase}-mask`, symbolCatalog(c.symbols)
              )}
            <g class="fp-glows"
               mask=${furniture.length ? `url(#${this._glowIdBase}-mask)` : nothing}>
              ${active.items.map((it, i) => {
                if (!it.glow) return nothing;
                const paint = glowPaint(it, renderHass?.states[it.entity]);
                // Walls block the pool (issue #108) — light stops at the room.
                return paint
                  ? renderGlow(it, paint, `${this._glowIdBase}-${i}`, lightWalls)
                  : nothing;
              })}
            </g>
            ${standing ? nothing : furniture.map(drawFurniture)}
            <!-- Sunlight through the openings. Under the walls on purpose:
                 light lands on the floor, and the walls stay crisp lines over
                 it rather than being tinted by the patches they let in. The
                 sun dimming further down is the whole-sky reading and still
                 has the last word — at night there is nothing to let in. -->
            ${(() => {
              if (!c.sunlight) return nothing;
              // A vertical section (issue #414) aims the light by the sun's
              // height as well as its bearing; a plan by the bearing alone.
              const sun = floorSunLight(
                c,
                active,
                renderHass?.states["sun.sun"]?.attributes?.azimuth,
                renderHass?.states["sun.sun"]?.attributes?.elevation
              );
              const opts = {
                dir: sun.dir,
                strength: sunlightStrengthOf(
                  c,
                  renderHass?.states["sun.sun"]?.attributes?.elevation
                ),
                // The clouds (issue #201) thin what the sun lights and
                // leave its shade, and a pinned plan ignores them the
                // same way — see sunThroughCloud.
                direct: sunThroughCloud(c, cloudCover(cloudCoverEntityOf(c), renderHass)),
                // How far a patch carries, shortened as the sun climbs
                // (issue #185): a midday sun drops its light almost
                // straight down and lays a short patch, an evening one
                // rakes it across the room. A pinned bearing states a
                // picture rather than reading the sky, so it keeps the
                // plain reach — same rule as the strength above.
                // Coerced here so the elevation still scales a sane
                // base — cssNumber is what the sun brightness above
                // already uses on its own hand-edited numbers. The
                // bounds live at the sink, in sunReachFraction.
                reach:
                  cssNumber(c.sunReach, SUN_REACH) *
                  (sunIsPinned(c) || !sun.scaleReach
                    ? 1
                    : sunReachScale(renderHass?.states["sun.sun"]?.attributes?.elevation)),
                ...openingLight,
                light: c.sunlightColor ?? SUN_LIGHT_COLOR,
                shade: c.sunShade === false ? null : (c.sunShadeColor ?? SUN_SHADE_COLOR),
              };
              return active.isOutdoor
                ? renderOutdoorSunlight(
                  blockingWallSegments,
                  c.width,
                  c.height,
                  `${this._wallMaskId}-sun`,
                  opts
                )
                : renderSunlight(
                  blockingWallSegments,
                  effectiveOpenings,
                  c.width,
                  c.height,
                  `${this._wallMaskId}-sun`,
                  opts
                );
            })()}
            <!-- Moonlight (issue #201): the same light through the same
                 openings, cool rather than warm, once the sun has set. -->
            ${moon
              ? svg`<g class="fp-moonlight">${moonLayer(`${this._wallMaskId}-moon`, MOON_LIGHT_COLOR)}</g>`
              : nothing}
            ${renderWallMask(effectiveOpenings, c.width, c.height, this._wallMaskId)}
            ${(standing ? flatWallSegments : roomWallSegments).map(
                (w) => svg`
                <g class="fp-wall-neon"><line x1=${w.x1} y1=${w.y1} x2=${w.x2} y2=${w.y2}
                      class="wall fp-wall ${isRailing(w) ? "railing" : ""}"
                      data-id=${cssIdent(w.id) ?? nothing}
                      mask=${`url(#${this._wallMaskId})`}
                      style=${w.divider ? dividerStrokeStyle() : wallStrokeStyle(w.thickness, w.kind)}
                      stroke-linecap="round" /></g>`
              )}
            <!-- Room outlines, above the walls they trace. An area polygon runs
                 down the centerline of the room's walls, so an outline drawn
                 with the fill is buried under the wall and never seen. Drawn
                 here it colors the wall instead. Same mask as the walls above,
                 so a doorway is a gap in the outline exactly as it is a gap in
                 the wall. Each live outline is clipped to its own room, so a
                 shared wall splits down the middle rather than going to
                 whichever area happens to sit later in the config. -->
            <g mask=${`url(#${this._wallMaskId})`}>
              ${active.areas?.map((a, i) =>
                renderAreaBorder(
                  a,
                  areaColor(a, a.entity ? renderHass?.states[a.entity]?.state : undefined),
                  `${this._wallMaskId}-area-${i}`
                )
              )}
            </g>
            <!-- LED strips (issue #298), above the flat walls: one snapped
                 onto a wall would be buried under it. Drawn in the isometric
                 view too, on the floor where its pool is — an off strip has
                 no icon of its own to fall back on (review on #372). -->
            ${active.items.map((it) => {
                const run = it.glow ? stripRun(it) : undefined;
                return run
                  ? renderStripLine(run, glowPaint(it, renderHass?.states[it.entity])?.color)
                  : nothing;
              })}
            ${repeat(
                // Keyed by id: switching floors must create fresh DOM nodes.
                // Unkeyed, Lit morphs floor A's openings into floor B's, and the
                // 0.5s leaf/panel transitions animate the leftover state — a
                // window briefly plays a door swing (issue #50).
                standing ? [] : effectiveOpenings,
                (o, i) => o.id || i,
                (o) => {
                  const style = this._openingStyle(o, renderHass);
                  const symbol = renderOpening(o, openingMotion(o) === "awning"
                    ? { ...style, amount: this._openingTween.value(`${o.id}:leaf`, style.amount ?? (style.open === false ? 0 : 1)) }
                    : style);
                  // Only an opening that answers gets a hit target — the same test
                  // devices get (issue #134), so an unbound opening is not a button
                  // that does nothing. A shutter-only opening does answer, which is
                  // why this is no longer `if (!o.entity)`.
                  if (!openingIsPressable(o, this._featuresOf)) return symbol;
                  // A transparent rect over the opening's wall gap gives a reliable
                  // hit target beyond the thin leaf/panel strokes.
                  // The gap for a wall opening, the whole rectangle for a
                  // skylight — see openingHitSize.
                  const hit = openingHitSize(o);
                  return svg`<g class="fp-opening" role="button" tabindex="0"
                    @action=${(ev: CustomEvent<{ action: "tap" | "hold" | "double_tap" }>) =>
                      this._onOpeningAction(ev, o)}
                    .actionHandler=${actionHandler({
                        // Only wait out the hold/double-tap timers when a gesture
                        // actually resolves: otherwise every tap on a plain
                        // contact sensor would sit for 500ms before answering.
                        hasHold: hasAction(this._openingPress(o, "hold")?.config),
                        hasDoubleClick: hasAction(this._openingPress(o, "double_tap")?.config),
                      })}>
                  ${symbol}
                  <rect class="fp-opening-hit"
                        x=${o.x - hit.width / 2} y=${o.y - hit.height / 2}
                        width=${hit.width} height=${hit.height}
                        transform="rotate(${o.angle} ${o.x} ${o.y})" />
                </g>`;
                })}
            ${repeat(
                  active.trackers ?? [],
                  (tr, i) => tr.id || i,
                  (tr) =>
                    renderTracker(tr, {
                      editing: false,
                      xReading: trackerSensorReading(renderHass?.states, tr.xSensor?.entity),
                      yReading: trackerSensorReading(renderHass?.states, tr.ySensor?.entity),
                      xPresent: trackerPresenceDetected(renderHass?.states, tr.xSensor?.presence),
                      yPresent: trackerPresenceDetected(renderHass?.states, tr.ySensor?.presence),
                    })
                )}
            <!-- Sun dimming (issue #113). Last inside the rotated group, so it
                 covers the whole plan; the device overlay below is HTML and
                 stays at full brightness, keeping icons and state readable at
                 night. pointer-events:none is not optional — this rect spans
                 the canvas, and without it every tappable opening underneath
                 stops responding (the lesson from #108). -->
            </g>
            ${standing
              ? this._renderIsoLayer({ ...active, furniture }, standingWallSegments, effectiveOpenings, c, rot, frame, rotTransform, drawFurniture, furnitureTone, renderHass,
                // Scrubbing history jumps from state to state on purpose;
                // easing between them would trail the scrubber.
                !replayState.enabled)
              : nothing}
            <g transform=${rotTransform || nothing}>
            ${c.sunDimming
              ? svg`${sunDimMask}<rect class="fp-sun-dim"
                            x=${-dimPad} y=${-dimPad}
                            width=${c.width + dimPad * 2}
                            height=${c.height + dimPad * 2}
                            fill="#000"
                            mask=${sunDimMask === nothing ? nothing : `url(#${sunDimMaskId})`}
                            opacity=${1 - sunLevel} />`
              : nothing
            }
            ${!iso ? this._renderPanelLeaderLines(visiblePanels) : nothing}
            </g>
            </g>
            ${iso ? this._renderIsoPanelLeaderLines(visiblePanels, c, rot) : nothing}
          </svg>`
        )}
          <!-- Hero props (P1): an empty canvas the WebGL layer draws into. It
               is Lit's node, so it lives exactly as long as the option is on
               and the 3D view is showing; the layer only ever writes pixels. -->
          ${this._heroOn ? html`<canvas class="hero-layer" aria-hidden="true"></canvas>` : nothing}
          <div
            class="items"
            style="--fp-inv-zoom:${zoomedOverlayScale(zoom.scale, c.zoomedOverlayScale)};--fp-furniture-inv-zoom:${1 / zoom.scale};"
          >
            ${active.areas?.map((a) => this._renderAreaLabel(a, c, rot, scale))}
            ${active.texts.map((t) => this._renderText(t, c, rot, scale))}
            ${repeat(
          // Keyed like the openings above: a floor switch must build fresh
          // nodes rather than morph one floor's badges into another's.
          active.openings.filter((o) => hasShutterMark(o)),
          (o, i) => `${o.id || i}-shutter`,
          (o) => this._renderShutterMark(o, c, rot, scale, renderHass)
        )}
            ${repeat(
          active.openings.filter((o) => hasOpeningMark(o)),
          (o, i) => `${o.id || i}-opening`,
          (o) => this._renderOpeningMark(o, c, rot, scale, renderHass)
        )}
            ${repeat(
              actionFurniture,
              (f, i) => f.id || i,
              (f) => this._renderFurnitureAction(f, c, rot, scale, floors, active.id, renderHass)
            )}
            ${repeat(
          // No entity filter: devices that exist physically but have no HA
          // entity still deserve their badge (issue #39). Keyed by id so a
          // floor switch builds fresh DOM (see the openings comment).
          // "Only when active" devices drop out here (issue #55), and so do
          // the ones that only show inside their own room (#222) or whose
          // visibility conditions fail (#407) — the
          // editor still draws them, dimmed, so they stay editable.
          active.items.filter(
            (it) =>
              (!it.follow || !!follow.get(it)) &&
              !itemHiddenWhenInactive(
                it,
                it.entity ? renderHass?.states[it.entity]?.state : undefined,
                renderHass
              ) && !itemHiddenUntilZoomed(it, zoomedArea)
              && isItemVisible(it, effHass)
          ),
          (it, i) => it.id || i,
          (it) => this._renderItem(it, c, rot, scale, renderHass, follow.get(it) ?? undefined)
        )}
            ${repeat(
          visiblePanels,
          (item, i) => item.panel.id || i,
          (item) => this._renderInfoPanel(item.panel, item.floor, c, rot, scale, renderHass, item.z)
        )}
          </div>
          </div>
          ${zoom.scale > 1
        ? html`<button
                class="zoom-out"
                title="Zoom out"
                aria-label="Zoom out"
                @click=${() => this._showWholePlan()}
              >
                <ha-icon icon="mdi:magnify-minus-outline"></ha-icon>
              </button>`
        : nothing}
          ${navigable && !c.showViewControls
        ? html`<div class="zoom-steps" role="group" aria-label="Zoom" @keydown=${this._onZoomKey}>
                <button
                  title="Zoom in"
                  aria-label="Zoom in"
                  ?disabled=${zoom.scale >= MAX_PLAN_ZOOM}
                  @click=${() => this._zoomStep(1)}
                >
                  <ha-icon icon="mdi:plus"></ha-icon>
                </button>
                <button
                  title="Zoom out a step"
                  aria-label="Zoom out a step"
                  ?disabled=${webgl ? false : isWholePlan(zoom)}
                  @click=${() => this._zoomStep(-1)}
                >
                  <ha-icon icon="mdi:minus"></ha-icon>
                </button>
              </div>`
        : nothing}
          ${roomFocus?.controls && focusRooms.length > 1
        ? html`<div class="room-focus" role="group" aria-label="Move between rooms">
                <button
                  title="Previous room"
                  aria-label="Previous room"
                  @click=${() => this._stepFocus(-1)}
                >
                  <ha-icon icon="mdi:chevron-left"></ha-icon>
                </button>
                <button title="Next room" aria-label="Next room" @click=${() => this._stepFocus(1)}>
                  <ha-icon icon="mdi:chevron-right"></ha-icon>
                </button>
              </div>`
        : nothing}
          <!-- A switcher the author placed on the plan (issue #281) stays on
               the plan, over the drawing and out of the room zoom's way. The
               unplaced one lives in the title row instead. -->
          ${switcherShown && placedSwitcher
        ? this._renderFloorSwitcher(floors, active, c, rot, renderHass, "plan")
        : nothing}
        </div>
        </div>
        </div>
        </div>
      </ha-card>
    `;
  }


  private _renderReplayPanel(): TemplateResult {
    return renderReplayPanel({ ...createReplayPanelProps(this._replayController), hass: this.hass });
  }

  private _renderFloorSwitcher(
    floors: Floor[],
    active: Floor,
    c: FloorplanCardConfig,
    rot: number = 0,
    renderHass?: RenderHass,
    where: "header" | "plan" = "plan",
  ): TemplateResult | typeof nothing {
    // Where the author put it (issue #281), mapped into the displayed frame
    // like every other anchor so a rotated card keeps it in the same corner of
    // the house. An unplaced switcher lives in the title row, not over the plan.
    const at = floorSwitcherAnchor(c);
    if (where === "header" ? !!at : !at) return nothing;
    const placed = at
      ? rotatePlanPoint(at.x, at.y, cssNumber(c.width, DEFAULT_WIDTH), cssNumber(c.height, DEFAULT_HEIGHT), rot)
      : undefined;
    const dims = rotatedCanvasSize(cssNumber(c.width, DEFAULT_WIDTH), cssNumber(c.height, DEFAULT_HEIGHT), rot);
    // The discovered HA-area entities come from the registries, which
    // renderHass does not carry; their states are in it, because they are
    // watched (`_syncSummaryDiscovery`).
    const summaries = floors.map((f) => {
      const s = floorSummaryShown(f, c.floorSummary)
        ? computeFloorSummary(f, renderHass, c.floorSummary, this._summaryHaEntities.get(f.id) ?? [])
        : undefined;
      return s?.enabled && s.badgeText ? s : undefined;
    });
    return html`
      <div
        class="floor-switcher ${floorSwitcherClasses(c, where === "header")} ${placed ? "placed" : ""} ${summaries.some(Boolean) ? "has-summaries" : ""}"
        part="floor-switcher"
        role="group"
        aria-label="Select floor"
        style=${placed
        ? `left:${(placed.x / dims.w) * 100}%; top:${(placed.y / dims.h) * 100}%;`
        : nothing}
      >
        ${floors.map((f, i) => {
          // Per-floor accent (issue #67): applied only while active so the
          // resting buttons stay theme-neutral. cssColor gates the config
          // string; no custom color falls back to the theme primary.
          const accent = f.id === active.id ? cssColor(f.color) : undefined;
          const summary = summaries[i];
          const titleText = summary?.tooltip || f.name;

          return html`
            <button
              type="button"
              class="floor-button ${f.id === active.id ? "active" : ""} ${summary ? "has-summary" : ""}"
              part=${f.id === active.id ? "floor-button floor-button-active" : "floor-button"}
              data-floor-id=${f.id}
              title=${titleText}
              aria-label=${titleText}
              aria-pressed=${f.id === active.id ? "true" : "false"}
              style=${accent ? `--fp-floor-accent:${accent};` : nothing}
              @click=${() => this._goToFloor(floors, f.id)}
            >
              ${summary
                ? html`
                    <span class="floor-button-title">${f.short || f.name}</span>
                    <span class="floor-button-summary">${summary.badgeText}</span>
                  `
                : f.short || f.name}
            </button>
          `;
        })}
      </div>
    `;
  }

  // skinTokens declares every --fp-skin-* default on :host (issue #122), and
  // skinPalettes the chosen skin's values on the same element (issue #155).
  // Both sit above <ha-card>, so a card-mod rule on that element beats them by
  // ordinary inheritance rather than needing !important. Palettes come second:
  // same specificity as the defaults, so tree order is what picks the skin.
  static styles = [
    skinTokens,
    skinPalettes,
    floorSwitcherStyles,
    css`
    ha-card {
      height: 100%;
      /* Never taller than the screen: the dashboard may reserve more rows than
         a phone can show. The stage shrinks to fit what is left. */
      max-height: var(--fp-card-max-height, calc(100vh - 112px));
      max-height: var(--fp-card-max-height, calc(100dvh - 112px));
      box-sizing: border-box;
      overflow: hidden;
      /* The skin paints the card, not just the plan: .plan is only the canvas
         box, and on a card that isn't the canvas's shape the rest would stay
         the Home Assistant theme's colour. Unskinned this is ha-card's own
         default chain, so nothing changes. */
      background: var(--fp-skin-card-bg, var(--ha-card-background, var(--card-background-color, #fff)));
      /* The title sits on that background, and ha-card colours it from this
         variable rather than inheriting — so a dark skin under a light Home
         Assistant theme would print a dark title on near-black. The default is
         ha-card's own. */
      --ha-card-header-color: var(--fp-skin-text, var(--primary-text-color));
      /* A column, so the stage takes the height left over after the card's
         own header rather than the card's whole height. With a title set, a
         full-height stage measures past the bottom of the card by exactly the
         header, and the plan is cut off by that much. */
      display: flex;
      flex-direction: column;
    }
    .card-shell {
      display: flex;
      flex-direction: column;
      gap: 0;
      /* In fixed-height dashboards (e.g. Sections rows), replay controls can
         extend past the visible card area. Keep content reachable by letting
         this inner shell scroll inside the card instead of clipping. */
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      /* Lets the view controls tighten on a narrow card (#436). */
      container: fp-card / inline-size;
    }
    .card-shell.replay-visible {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
    }
    .card-shell.replay-visible .stage {
      min-height: 0;
    }
    .card-content {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
      min-width: 0;
    }
    /* Title row: the card's own title on the left, the unplaced floor switcher
       on the right, in one line. */
    .card-top {
      /* A zoomed room can paint past the stage; the title row and its floor
         buttons must stay above it, as the view controls already do. */
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 8px 12px;
      flex: 0 0 auto;
      min-width: 0;
      padding: 2px 8px 0;
    }
    .card-title {
      flex: 1 1 auto;
      min-width: 0;
      margin: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--ha-card-header-font-size, 24px);
      font-weight: 400;
      line-height: 1.2;
      color: var(--ha-card-header-color, var(--primary-text-color));
    }
    @container fp-card (max-width: 449px) {
      .card-top { padding: 2px 6px 0; gap: 8px; }
      .card-title { font-size: var(--ha-card-header-font-size, 20px); }
    }
    .stage {
      position: relative;
      width: 100%;
      aspect-ratio: var(--fp-stage-ratio);
      /* Takes the space the header leaves, and may shrink below its content:
         without min-height a flex item floors at its content size and the
         plan pushes the stage past the card again. */
      flex: 1 1 auto;
      min-height: 0;
      padding: 0;
      /* Centres the plan box in whatever the card was given, and makes the
         stage's own height queryable so the plan can size against it. */
      display: flex;
      align-items: center;
      justify-content: center;
      container-type: size;
    }
    .plan {
      position: relative;
      /* Older WebViews reject the inline cqh width. With only absolutely
         positioned children, auto width collapses the plan to zero (#339). */
      width: 100%;
      height: auto;
    }
    /* Initial paint gate: nothing inside the drawing shows — not the plan,
       not the device badges that would otherwise float over an empty box —
       until the view is ready. Opacity rather than visibility so the box keeps
       its layout and hit-testing. In WebGL the canvas itself stays painted
       (transparent until its first frame): hiding the canvas behind opacity 0
       let mobile browsers discard the frame until the next touch. */
    .plan.loading:not(.webgl) { opacity: 0; }
    .plan.webgl.loading .items { opacity: 0; }
    .plan-loading {
      position: absolute;
      inset: 0;
      z-index: 3;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }
    .plan-loading-bar {
      position: relative;
      display: block;
      width: min(160px, 40%);
      height: 4px;
      border-radius: 999px;
      overflow: hidden;
      background: var(--divider-color, rgba(127, 127, 127, 0.25));
    }
    .plan-loading-bar::after {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 40%;
      border-radius: inherit;
      background: var(--primary-color, #03a9f4);
      animation: fp-loading-slide 1.1s ease-in-out infinite;
    }
    @keyframes fp-loading-slide {
      0% { transform: translateX(-120%); }
      100% { transform: translateX(350%); }
    }
    @media (prefers-reduced-motion: reduce) {
      .plan-loading-bar::after { animation: none; width: 100%; opacity: 0.6; }
    }
    /* 100cqh read 0 on this engine (issue #406): the same fit, from the
       stage's measured height. !important to beat the inline width. */
    :host([fit-measured]) .plan {
      width: min(100%, calc(var(--fp-stage-h) * var(--fp-plan-w) / var(--fp-plan-h))) !important;
    }
    /*
     * overlayScale: plan. The container is .plan, not .stage: since #115 the
     * stage is only the box the plan is *centred in*, and it is wider than the
     * plan on any card that isn't the canvas's ratio. Measuring the stage would
     * oversize every label by exactly the letterboxing.
     *
     * --fp-u -- one canvas unit as a length -- is declared on the overlay
     * *inside* .plan rather than on .plan itself. Both work today: --fp-u is an
     * unregistered custom property, so its value is substituted as a token
     * stream and the cqw resolves wherever it is finally used -- always a
     * descendant of .plan. Declaring it here is what stays correct if --fp-u is
     * ever registered with @property, which would resolve the cqw at the
     * declaring element instead. (.plan's own width reads 100cqh against
     * .stage, since container units look at an element's *ancestor* container;
     * adding inline-size containment to .plan doesn't disturb it.)
     *
     * inline-size containment is enough for cqw and is cheaper than the size
     * containment .stage needs; .plan's height comes from its inline
     * aspect-ratio, so nothing here depends on the overlay's own size.
     */
    .plan.scale-plan {
      container-type: inline-size;
    }
    /*
     * The unit itself, declared twice on purpose.
     *
     * The fallback in var(--fp-u, 1px) is not the safety net it looks like: it
     * fires when the property is *unset*, never when its value fails to
     * resolve. A browser with no container queries parses the calc quite
     * happily -- a custom property takes almost any token stream -- and then
     * every property using it is invalid at computed-value time, so each falls
     * back to its own initial value. Width becomes auto, and a badge collapses
     * to its borders: about 3px, with its label landing on top of it because
     * the item's box collapsed with it.
     *
     * So the plain value is declared first, and the container-query one only
     * where it can actually be computed. One pixel per canvas unit is exactly
     * what overlayScale fixed draws, which is the right thing to degrade to: a
     * plan that looks like it did before canvas units existed, rather than one
     * with 3px badges.
     *
     * The guard tests the unit as well as the property, because they are two
     * features and only one of them is what the declaration is made of. A
     * browser with container-type but no cqw would pass a check for the
     * property and then fail on the value, which is the exact collapse this is
     * here to stop. Test what is actually used; it costs one more clause.
     */
    .plan.scale-plan .items {
      --fp-u: 1px;
    }
    @supports (container-type: inline-size) and (width: 1cqw) {
      .plan.scale-plan .items {
        /* Clamp the shared unit so badges and their text keep their proportions.
           The drawing and overlay positions still follow the actual plan size. */
        --fp-u: calc(max(100cqw, var(--fp-min-w, 0px)) / var(--fp-plan-w));
      }
    }
    /* The measures that aren't config-driven, so they never reach an inline
       style. Label padding goes to em rather than canvas units because it
       should track the label's own size either way.
       Hairlines are deliberately left alone: a badge border and the label's
       drop shadow are 1px-ish either way, and scaling them with the plan puts
       them below a pixel on exactly the small cards this mode is for. Skins
       own those tokens now in any case. */
    .plan.scale-plan .label {
      padding: 0.08em 0.33em;
      border-radius: 0.33em;
    }
    .plan.scale-plan .item > .label {
      top: calc(100% + 0.17em);
    }
    /* The side positions measure their gap in em too, so it tracks the label
       with the plan exactly as the below position's does. Restating top
       because the rule above sets it for every label. */
    .plan.scale-plan .item > .label.label-left,
    .plan.scale-plan .item > .label.label-right {
      top: 50%;
    }
    .plan.scale-plan .item > .label.label-left {
      right: calc(100% + 0.33em);
    }
    .plan.scale-plan .item > .label.label-right {
      left: calc(100% + 0.33em);
    }
    .plan.scale-plan .item > .label.label-above {
      top: auto;
      bottom: calc(100% + 0.17em);
    }
    .plan.scale-plan .item > .label.label-below.centred {
      top: 50%;
    }
    .floor-switcher {
      position: absolute;
      top: 8px;
      right: 8px;
      pointer-events: auto;
      z-index: 1;
    }
    /* The title row's switcher: in flow, on the right of the title, horizontal
       unless the author asked for a vertical column. */
    .card-top .floor-switcher {
      position: static;
      top: auto;
      right: auto;
      flex: 0 1 auto;
      max-width: 100%;
      min-width: 0;
      margin-left: auto;
      z-index: auto;
    }
    .card-top .floor-switcher.has-summaries {
      max-height: none;
      margin: 0;
      padding: 0;
    }
    /* Placed by the author (issue #281). The corner rules above are overridden
       rather than made conditional, so a plan that sets no position emits no
       inline style and renders exactly as it always has. The right:auto is the
       load-bearing half: without it the block is pinned to both edges and the
       left the card just set does nothing but stretch it. */
    .floor-switcher.placed {
      right: auto;
      width: max-content;
      transform: translate(-50%, -50%);
    }
    /* Centred on its anchor in both axes, so the point you drop it on is the
       middle of the block rather than a corner of it — which is what makes a
       drag feel like it is holding the thing it is holding. A wrapped compact
       row centres the same way. */
    .floor-switcher button {
      cursor: pointer;
    }
    .floor-switcher button:focus-visible {
      outline: 2px solid var(--primary-color, #03a9f4);
      outline-offset: 2px;
    }
    /* The compact title, in the title row left of the floor buttons. Styled
       as a chip so a free-standing card keeps the same look it had over the
       drawing. Same tokens as the floor buttons beside it, so a skin carries
       both. */
    .plan-title {
      flex: 0 1 auto;
      min-width: 0;
      /* Leaves room for the floor row on the right, so a long title ellipsises
         rather than running under the buttons. */
      max-width: 45%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      border: 1px solid var(--fp-skin-badge-border, var(--divider-color, #ccc));
      background: var(--fp-skin-badge-bg, var(--card-background-color, #fff));
      color: var(--fp-skin-text, var(--primary-text-color));
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 13px;
      font-weight: 500;
      line-height: 1;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    }
    /* Zoom-to-room (tap an area). One wrapper around both the SVG and the
       HTML overlay so a transform here reframes both layers identically —
       transform-origin:0 0 matches the translate-percent math in
       areaZoomTransform(). Setting a transform (even the identity) makes this
       div establish the containing block for its absolutely-positioned
       svg/.items children, so it needs the same inset:0 they'd otherwise use. */
    /* Orbit frames already interpolate the geometry and room framing. CSS
       transitions would trail behind them and briefly detach overlay scales. */
    .rotating .plan-zoom, .rotating .item, .rotating .text,
    .rotating .area-label, .rotating .fp-furniture-link, .rotating .shutter-mark {
      transition: none;
    }
    .plan-zoom {
      position: absolute;
      inset: 0;
      transform-origin: 0 0;
      transition: transform 0.4s ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .plan-zoom {
        transition: none;
      }
    }
    /* A light layer that pulses (FloorLightLayer.flicker), like a TV changing scenes. */
    .fp-flicker { animation: fp-flicker 7s infinite; }
    @keyframes fp-flicker {
      0% { opacity: 1; } 9% { opacity: 0.72; } 14% { opacity: 0.95; } 31% { opacity: 0.8; }
      38% { opacity: 1; } 52% { opacity: 0.66; } 57% { opacity: 0.9; } 74% { opacity: 0.78; }
      83% { opacity: 1; } 91% { opacity: 0.85; } 100% { opacity: 1; }
    }
    /* A light layer that pulses clearly (FloorLightLayer.pulse): an alert. */
    .fp-pulse { animation: fp-pulse 2.4s ease-in-out infinite; }
    @keyframes fp-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
    @media (prefers-reduced-motion: reduce) { .fp-flicker, .fp-pulse { animation: none; } }
    /* Overlays (Floor.overlays) fade in and out rather than snapping. */
    .fp-overlay { opacity: 0; transition: opacity 0.6s ease; }
    .fp-overlay.shown { opacity: 1; }
    /* A newly drawn overlay fades in from 0 (where @starting-style is supported). */
    @starting-style {
      .fp-overlay.shown { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-overlay { transition: none; }
    }
    /* Free zoom (issue #446). The gesture is claimed only while there is
       something to pan: an unzoomed plan keeps the page's own touch scrolling. */
    /* Two-finger pinch: one finger still scrolls the page, but the browser
       leaves pinch-zoom to the card rather than zooming the whole dashboard. */
    .plan.pinchable {
      touch-action: pan-x pan-y;
    }
    .plan.pannable {
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
    }
    .plan.panning { cursor: grabbing; }
    .plan.panning .plan-zoom { transition: none; }
    /* Navigation (navigation3d in the 3D view, navigation2d in the flat one).
       The gesture is claimed when the finger lands — a browser decides then
       what the gesture means, so claiming it on the second finger is too late
       — but only its sideways part: pan-y keeps the page's own vertical
       scrolling, and leaving pinch out of the browser's hands is what lets two
       fingers reach the card at all. Up or down on the plan still scrolls the
       dashboard; across it turns the house (3D) or moves the picture (2D). */
    .plan.nav3d,
    .plan.nav2d {
      touch-action: pan-y;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
    }
    .plan.nav3d.panning,
    .plan.nav2d.panning { cursor: grabbing; }
    /* WebGL 3D (renderer: "webgl"). The canvas draws the house; the SVG is
       still built (the editor and the fallback share it) but hidden, and the
       CSS transform is off because the camera owns the view. The whole
       gesture belongs to the card here: a 3D viewer that leaves the vertical
       swipe to the page cannot be tilted. */
    /* The 3D view fills its box. On a phone held upright, the canvas ratio
       would leave a wide 16:9 strip (the SVG isometric view always projects
       to a wide strip, whatever the plan's own shape); give the stage a tall
       box so the 3D view uses the screen. The plan stays fitted and centred
       inside it, as the WebGL camera does. In a fixed-height dashboard the
       stage still shrinks to the slot it is given (flex, min-height 0). */
    @media (orientation: portrait) and (max-width: 900px) {
      .stage.iso-stage {
        aspect-ratio: auto;
        height: min(calc(100vh - 190px), 140vw);
        height: min(calc(100dvh - 190px), 140vw);
      }
    }
    .plan.webgl {
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      cursor: grab;
    }
    .plan.webgl.panning { cursor: grabbing; }
    .plan.webgl svg { display: none; }
    .plan.webgl .plan-zoom { transform: none !important; transition: none; }
    .webgl-3d {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    /* Hero props (P1). The canvas covers the plan box inside .plan-zoom, so it
       inherits the pan, the zoom and the viewer's turn from the transform the
       card already writes; pointer-events none keeps every tap, hold and
       double-tap on the SVG underneath. The .items overlay comes after it, so
       badges and labels stay above the mesh. */
    .hero-layer {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .zoom-steps {
      position: absolute;
      right: 8px;
      bottom: 8px;
      z-index: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .zoom-steps button {
      cursor: pointer;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      border-radius: 6px;
      padding: 4px;
      line-height: 0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
      touch-action: manipulation;
    }
    /* Grey the glyph, not the button: a see-through button lets a device in
       the corner show through it. */
    .zoom-steps button:disabled { color: var(--disabled-text-color, #bdbdbd); cursor: default; }
    /* The room-focus controls (issue #261), sharing the zoom-out button's look
       and its corner — it is the same job, one room further along. */
    .room-focus {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 1;
      display: flex;
      gap: 4px;
    }
    .room-focus button {
      cursor: pointer;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      border-radius: 6px;
      padding: 4px;
      line-height: 0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    }
    .export-bar {
      position: relative;
      z-index: 2;
      background: var(--card-background-color, #fff);
      display: flex;
      flex: 0 0 auto;
      justify-content: flex-end;
      padding: 8px 12px;
      border-top: 1px solid var(--divider-color, #e2e7ea);
    }
    .export-bar button {
      font: inherit;
      font-size: 12px;
      color: var(--primary-text-color, #222);
      background: var(--card-background-color, #fff);
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 6px;
      padding: 8px 12px;
      cursor: pointer;
    }
    .zoom-out {
      position: absolute;
      top: 8px;
      left: 8px;
      z-index: 1;
      cursor: pointer;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color);
      border-radius: 6px;
      padding: 4px;
      line-height: 0;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
    }
    .area-tap-target {
      cursor: pointer;
    }
    /* Furniture surfaces always pass input to the room, including pieces with
       actions. Card-only: the editor must still select and move the drawing. */
    .fp-furniture { pointer-events: none; }
    .fp-furniture-link {
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      /* The visible circle is the whole hit target. Under overlayScale: fixed
         it stays finger-sized, independent of canvas scale, projection and
         room zoom; under plan it scales with the drawing like the badges. */
      box-sizing: border-box;
      /* width, height and the glyph size are inline: they follow overlayScale. */
      border-radius: 50%;
      border: 1px solid var(--fp-skin-text, var(--primary-text-color, #212121));
      background: var(--fp-skin-paper, var(--card-background-color, #fff));
      color: var(--fp-skin-text, var(--primary-text-color, #212121));
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
      transform: translate(-50%, -50%) scale(var(--fp-furniture-inv-zoom, 1));
      transition: transform 0.4s ease;
      pointer-events: auto;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
      user-select: none;
    }
    .fp-furniture-link ha-icon {
      display: flex;
      pointer-events: none;
    }
    /* Device-mode furniture: the round control is an ordinary device badge, so
       the skin, state and active colours apply; only its box size is inline. */
    .fp-furniture-device > .fp-furniture-link {
      position: relative;
      inset: auto;
      transform: none;
      transition: none;
      border-radius: var(--fp-skin-badge-radius, 50%);
      border: var(--fp-skin-badge-border-width, 1.5px) solid var(--fp-skin-badge-border, var(--divider-color, #ccc));
      background: var(--fp-skin-badge-bg, var(--card-background-color, #fff));
      color: var(--fp-skin-text, var(--primary-text-color));
      box-shadow: var(--fp-skin-badge-shadow, 0 1px 3px rgba(0, 0, 0, 0.2));
      box-sizing: border-box;
    }
    .fp-furniture-device > .fp-furniture-link ha-icon {
      display: flex;
      pointer-events: none;
    }
    /* A piece whose icon is hidden (issue #362): the drawing is the target. */
    .fp-furniture-hit { cursor: pointer; outline: none; }
    .fp-furniture-hit .fp-furniture, .fp-furniture-hit .fp-iso-face { pointer-events: auto; }
    /* CSS outline on an SVG <g> is not painted reliably, so keyboard focus
       draws a stroked box around the piece instead: 2 screen pixels at any
       canvas scale. */
    .fp-furniture-focus {
      display: none;
      fill: none;
      stroke: var(--fp-skin-text, var(--primary-text-color, #212121));
      stroke-width: 2;
      vector-effect: non-scaling-stroke;
      pointer-events: none;
    }
    .fp-furniture-hit:focus-visible .fp-furniture-focus { display: inline; }
    .fp-furniture-link:focus-visible {
      outline: 2px solid var(--fp-skin-text, var(--primary-text-color, #212121));
      outline-offset: 2px;
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-furniture-link { transition: none; }
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
    }
    /* Sunlight through the openings. Paint only — the plan underneath stays
       pressable, which is what pointer-events:none is here for (#108). */
    .fp-sunlight {
      pointer-events: none;
    }
    /* No fill declaration here, deliberately. CSS beats the presentation attribute — the same rule the
       wall below relies on — and a patch of sunlight is filled with a
       *gradient* the renderer builds per opening. A flat colour declared here
       silently discards it: the markup keeps saying url(#…), the computed
       style says rgb(…), and the light comes out as a hard slab no matter
       what shape the falloff is given. That is issue #185, and it survived
       four rewrites of the falloff because every one of them was correct and
       none of them was ever used.

       The skin still applies: --fp-skin-sunlight is read by SUN_LIGHT_COLOR
       and lands on the gradient's own stops. */
    .wall {
      stroke: var(--fp-skin-wall, var(--primary-text-color));
      /* CSS beats the presentation attribute, so the skin sets the wall's
         weight while WALL_THICKNESS keeps owning the geometry the doorway
         mask and the opening symbols are cut from. Capped at 10 for that
         reason — see MAX_SKIN_WALL_WIDTH. */
      stroke-width: var(--fp-skin-wall-width, 8);
    }
    /* A railing (issue #182) is the same line at RAILING_WEIGHT of the weight,
       so it reads as a barrier beside the walls in every skin. An explicit
       thickness is scaled inline by wallStrokeStyle instead, which wins. */
    .wall.railing {
      stroke-width: calc(var(--fp-skin-wall-width, 8) * 0.4);
    }
    /* Neon, for the skins that want it. Everyone else gets none, which costs
       nothing.

       Two things about where this sits, and both matter.

       It is *outside* the doorway mask. CSS applies filter before mask, so a
       filter on the wall itself is computed from the uncut wall: the mask then
       removes the wall body but not the outer halo, and the leftover fringe
       runs straight through every opening. The doorway cut clears
       WALL_THICKNESS + 4 (12 units, so +-6 from the centreline) while a
       drop-shadow of blur 4 reaches about +-8.5, and that difference is
       exactly what leaked. Measured on a Tron render: 35.6 luminance inside an
       opening against a 7.8 background, versus 7.8 with the filter out here.

       It is also *per wall*, not one group around the whole collection.
       Wrapping them all together would composite the strokes before filtering,
       so two walls meeting at a corner glow once instead of twice and every
       joint quietly dims. Per-wall keeps the accumulation the card has always
       had, and keeps the editor honest, since _renderWall wraps each wall the
       same way. See issue #203. */
    .fp-wall-neon {
      filter: var(--fp-skin-wall-filter, none);
    }
    /* The isometric view (issue #261). Faces take the skin's wall colour; the
       shade laid over a side is what makes a box read as a box; a furniture
       block keeps the paper on top so its glyph still reads. Wall faces pass
       taps through; opening panels and furniture keep their own actions. */
    .fp-iso-wall polygon, .fp-iso-railing polygon, .fp-iso-sill polygon { stroke: none; }
    /* Everything standing in the wall plane fades together. A closed door leaf
       left at full opacity read as a patch of wall that had refused to turn
       transparent, which is what it looks like from the front (issue #261
       review). Glazed panels keep their own glass alpha instead. */
    .fp-iso-wall, .fp-iso-railing, .fp-iso-sill, .fp-iso-panel:not(.fp-iso-glazed),
    .fp-iso-leaf:not(.fp-iso-glazed) {
      opacity: var(--fp-wall-opacity, 1);
    }
    .fp-iso-panel {
      pointer-events: none;
      fill: var(--fp-iso-color, var(--fp-skin-wall, var(--primary-text-color, #212121)));
      stroke: var(--fp-iso-color, var(--fp-skin-wall, var(--primary-text-color, #212121)));
      stroke-width: 1;
      stroke-linejoin: round;
    }
    .fp-iso-glazed {
      fill: #8ec5ff;
      fill-opacity: 0.35;
    }
    /* A door's own leaf is a slab, not a pane: its faces take the leaf's
       colour, so a shut door reads as a door in its frame rather than as a
       patch of wall, and an open one stands in the room in the accent. */
    .fp-iso-leaf .fp-iso-face {
      fill: var(--fp-iso-color, var(--fp-skin-wall, var(--primary-text-color, #212121)));
      stroke: var(--fp-iso-color, var(--fp-skin-wall, var(--primary-text-color, #212121)));
      stroke-width: 1;
      stroke-linejoin: round;
    }
    .fp-iso-leaf.fp-iso-glazed .fp-iso-face {
      fill: #8ec5ff;
      fill-opacity: 0.35;
    }
    .fp-iso-opening-hit {
      pointer-events: none;
      fill: transparent;
      stroke: none;
    }
    .fp-iso-opening-button { cursor: pointer; }
    .fp-iso-opening-button > polygon { pointer-events: auto; }
    .fp-iso-opening-button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); }
    .fp-iso-face {
      fill: var(--fp-skin-wall, var(--primary-text-color, #212121));
      stroke: var(--fp-skin-wall, var(--primary-text-color, #212121));
      stroke-width: 0.6;
      stroke-linejoin: round;
      pointer-events: none;
    }
    .fp-iso-furniture .fp-iso-face {
      fill: var(--fp-iso-color, var(--fp-skin-furniture, #9e9e9e));
      stroke: var(--fp-iso-color, var(--fp-skin-furniture, #9e9e9e));
    }
    .fp-iso-furniture .fp-iso-top {
      fill: var(--fp-skin-bg, var(--card-background-color, #fff));
    }
    .fp-iso-roof .fp-iso-face, polygon.fp-iso-roof {
      fill: var(--fp-iso-color, #8d6e63);
      stroke: rgba(0, 0, 0, 0.28);
      stroke-width: 1.2;
      stroke-linejoin: round;
      pointer-events: none;
    }
    .fp-iso-roof.fp-iso-slab .fp-iso-face,
    .fp-iso-slab .fp-iso-face {
      stroke: none;
    }
    .fp-iso-roof-line {
      stroke: rgba(0, 0, 0, 0.28);
      stroke-width: 1.2;
      stroke-linecap: round;
      pointer-events: none;
    }
    .fp-iso-roof-button {
      cursor: pointer;
    }
    .fp-iso-roof-button .fp-iso-face,
    .fp-iso-roof-button polygon.fp-iso-roof {
      pointer-events: auto;
    }
    .fp-iso-roof-button:focus-visible {
      outline: 2px solid var(--primary-color, #03a9f4);
    }
    .fp-iso-shade {
      fill: #000;
      /* Stroked in its own colour, like the face under it: two pieces of one
         wall meet edge to edge, and without this each anti-aliased edge shows
         through the other as a hairline. */
      stroke: #000;
      stroke-width: 0.6;
      stroke-linejoin: round;
      pointer-events: none;
    }
    .fp-iso-glass {
      fill: #8ec5ff;
      fill-opacity: 0.35;
      stroke: var(--fp-skin-wall, var(--primary-text-color, #212121));
      stroke-width: 0.6;
      pointer-events: none;
    }
    /* Dead-space hatching (issue #88). It spans whole regions of the plan, so
       without this it swallows every tap inside one — and a sealed region is
       exactly where a tappable door might sit on the boundary. Same lesson as
       the light pools below (#108). */
    .fp-dead-space {
      pointer-events: none;
    }
    /* Sun dimming (issue #113): decoration, never a pointer target. The
       transition matters — HA steps the sun elevation every ~30s, and without
       it dusk arrives as a series of visible jumps rather than a fade. */
    .fp-sun-dim {
      pointer-events: none;
      transition: opacity 2s linear;
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-sun-dim { transition: none; }
    }
    /* Light pools (issue #6). "isolation" gives the layer its own compositing
       group, so the pools blend with each other but not with the plan beneath
       — screening against a light theme's white background would wash them
       out entirely. Inside that group "screen" makes overlapping lights add,
       so two lamps brighten where they meet instead of the topmost winning. */
    .fp-glows {
      isolation: isolate;
      /* Light is decoration and must never take a click: these are filled
         circles drawn over the plan, so without this they swallow every tap
         inside the pool — devices stop responding under a lit lamp, and in
         the editor whole rooms become unselectable (issue #108). */
      pointer-events: none;
    }
    .fp-glow {
      mix-blend-mode: screen;
      /* Follow the light rather than snapping: a dimmer ramp reads as a ramp. */
      transition: opacity 0.4s ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-glow {
        transition: none;
      }
    }
    /* An LED strip's run (issue #298): thin and round-ended, so it never reads
       as a wall. Dashed while off, the light's own colour while on. */
    .fp-strip {
      stroke: var(--secondary-text-color, #888);
      stroke-width: 3;
      stroke-linecap: round;
      stroke-dasharray: 2 5;
      opacity: 0.7;
      pointer-events: none;
    }
    .fp-strip.on {
      stroke-dasharray: none;
      opacity: 1;
    }
    .fp-door-leaf,
    .fp-leaf-r {
      transform-box: fill-box;
      transition: transform 0.5s ease;
    }
    .fp-door-leaf {
      transform-origin: left center;
    }
    .fp-leaf-r {
      transform-origin: right center;
    }
    .fp-door-leaf rect,
    .fp-leaf-r rect {
      transition: fill 0.5s ease;
    }
    .fp-door-arc {
      transition: stroke-dashoffset 0.5s ease, stroke 0.5s ease;
    }
    .fp-opening {
      cursor: pointer;
    }
    .fp-opening-hit {
      fill: transparent;
      pointer-events: all;
    }
    /* Shutter badge (issue #74 follow-up): screen-sized, so it stays legible
       whatever canvas units the plan is drawn in — the same reason device
       badges are sized in pixels. Sits in the .items overlay, which is
       pointer-events:none, so it takes its own back. */
    .shutter-mark {
      position: absolute;
      /* transform is set inline: the pixel push along the wall normal. */
      pointer-events: auto;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      /* width/height are inline: they follow overlayScale (#148). */
      border-radius: 50%;
      background: var(--fp-skin-paper, var(--card-background-color, #fff));
      border: 1px solid var(--fp-skin-wall, var(--primary-text-color, #212121));
      color: var(--fp-skin-wall, var(--primary-text-color, #212121));
      opacity: 0.75;
      transition: color 0.3s ease, opacity 0.3s ease, border-color 0.3s ease;
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
      user-select: none;
    }
    /* Open: the accent, said twice — the glyph is already the "open" half of
       HA's icon pair, and the colour repeats it for a glance across the room. */
    .shutter-mark.on {
      color: var(--fp-active, var(--fp-skin-accent, var(--primary-color, #03a9f4)));
      border-color: var(--fp-active, var(--fp-skin-accent, var(--primary-color, #03a9f4)));
      opacity: 1;
    }
    .shutter-mark ha-icon {
      /* --mdc-icon-size is inline, for the same reason. */
      display: flex;
    }
    .fp-slide-panel {
      transform-box: fill-box;
      transition: transform 0.5s ease;
    }
    .fp-slide-panel rect {
      transition: fill 0.5s ease;
    }
    /* Roll-up curtain (garage / roller shutter): thins onto the track line. */
    .fp-roll-curtain {
      transform-box: fill-box;
      transform-origin: center;
      transition: transform 0.5s ease;
    }
    .fp-roll-curtain rect {
      transition: fill 0.5s ease;
    }
    .items {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    /* A device's hit area is what you can *see* of it — the badge and its
       label — not the box its decoration happens to fill.

       A presence ripple is 80–110px of mostly empty air, and the anchor grew
       to hold it: a 30px motion icon behaved like a 110px square button, which
       also swallowed taps meant for the plan underneath it. The ring is
       decoration; it says "presence here", it is not a control. So the anchor
       stops taking pointer events and the parts that are the device take them
       back. */
    .item {
      position: absolute;
      /* Counter-scaled against the zoom-to-room transform (--fp-inv-zoom,
         set on .items) so a badge stays a constant, legible screen size
         instead of ballooning with the room it's tapped into. Same duration
         and easing as .plan-zoom's own transition, so the zoom and its
         counter-scale animate in lockstep — without this the custom property
         changes in a single frame while the plan takes 0.4s to catch up, and
         every badge is briefly the wrong size mid-transition. */
      transform: translate(-50%, -50%) scale(var(--fp-inv-zoom, 1));
      transition: transform 0.4s ease;
      pointer-events: none;
      /* Not a hand: a device with nothing bound, or tap_action set to none,
         is not a button (issue #134). Only .interactive gets the pointer. */
      cursor: default;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    /* A device following a room (FloorItem.follow) glides to the new room. */
    .item.following {
      transition: transform 0.4s ease, left 1.2s ease-in-out, top 1.2s ease-in-out;
    }
    @media (prefers-reduced-motion: reduce) {
      .item.following { transition: transform 0.4s ease; }
    }
    .item .badge,
    .item .label {
      pointer-events: auto;
    }
    /* .stack-icon spans the whole ripple (inset: 0), so it has to stay out of
       the way too — the badge inside it is the target, not its wrapper. */
    .stack-icon,
    .ripple,
    .press-ink {
      pointer-events: none;
    }
    /* A ripple-only device draws no badge, so its centre has to answer for it,
       or switching the badge off would leave the device unclickable. The dot
       is 8px across; this gives it a real touch target without drawing one.
       Deliberately a fixed size, and not scaled by overlayScale (#148): a
       minimum touch target is about fingers, which do not shrink with the
       plan. */
    .item.interactive .ripple .dot {
      pointer-events: auto;
      position: relative;
    }
    .item.interactive .ripple .dot::after {
      content: "";
      position: absolute;
      left: 50%;
      top: 50%;
      width: ${MIN_TOUCH_TARGET}px;
      height: ${MIN_TOUCH_TARGET}px;
      transform: translate(-50%, -50%);
      border-radius: 50%;
    }
    .item.interactive {
      cursor: pointer;
      /* Stops the long-press magnifier / text selection on touch from firing
         over a device you are only trying to press. */
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
      user-select: none;
    }

    /* ---- Press feedback (issue #134) -------------------------------------
       Chosen plan-wide; the stage carries press-scale / press-ripple /
       press-flash / press-none and each rule below is scoped to its own.
       Only .interactive devices respond, so nothing animates that would not
       then do something. */

    /* Scale: the transform has to repeat the translate, since .item is
       centred on its own anchor and a bare scale() would drop that and jump
       the device down-right by half its size. Also has to repeat the
       zoom-to-room counter-scale (--fp-inv-zoom) and multiply rather than
       replace it — restating scale(${PRESS_SCALE}) alone would drop the
       counter-scale along with the translate, and a badge held down at 4x
       zoom would balloon to roughly 4x its resting size instead of shrinking. */
    .press-scale .item.interactive {
      transition: transform ${PRESS_OUT_MS}ms cubic-bezier(0.2, 0.8, 0.3, 1);
    }
    .press-scale .item.interactive:active {
      transform: translate(-50%, -50%) scale(calc(var(--fp-inv-zoom, 1) * ${PRESS_SCALE}));
      transition-duration: ${PRESS_IN_MS}ms;
    }

    /* Flash: drop-shadow rather than a box-shadow or a background, so the halo
       follows whatever the device actually draws — the badge's circle, a bare
       ripple ring, the label — instead of a rectangle around it. */
    .press-flash .item.interactive {
      transition: filter ${PRESS_OUT_MS}ms ease-out;
    }
    .press-flash .item.interactive:active {
      filter: drop-shadow(0 0 5px var(--fp-skin-accent, var(--primary-color, #03a9f4)));
      transition-duration: ${PRESS_IN_MS}ms;
    }

    /* Ink: a circle spreading from the touch point. Positioned by
       _startInk, which is the only thing that knows where the finger landed. */
    .press-ink {
      position: absolute;
      left: var(--fp-ink-x, 50%);
      top: var(--fp-ink-y, 50%);
      width: 0;
      height: 0;
      border-radius: 50%;
      /* Decoration: it must never swallow the tap it is reporting. */
      pointer-events: none;
      opacity: 0;
      background: currentColor;
    }
    .press-ink.inking {
      animation: fp-press-ink 520ms ease-out;
    }
    @keyframes fp-press-ink {
      from {
        width: 0;
        height: 0;
        margin: 0;
        opacity: 0.32;
      }
      to {
        width: 120px;
        height: 120px;
        margin: -60px 0 0 -60px;
        opacity: 0;
      }
    }

    /* Reduced motion keeps the feedback and drops the movement: the halo, with
       no transition. Removing the effect outright would answer an
       accessibility preference by taking the affordance away. */
    @media (prefers-reduced-motion: reduce) {
      .press-scale .item.interactive,
      .press-flash .item.interactive,
      .press-ripple .item.interactive {
        transition: none;
      }
      .press-scale .item.interactive:active {
        transform: translate(-50%, -50%) scale(var(--fp-inv-zoom, 1));
      }
      .press-scale .item.interactive:active,
      .press-ripple .item.interactive:active,
      .press-flash .item.interactive:active {
        filter: drop-shadow(0 0 5px var(--fp-skin-accent, var(--primary-color, #03a9f4)));
      }
      .press-ink.inking {
        animation: none;
      }
    }
    /*
     * The item's x/y anchors its icon, not its icon-plus-label. Were the label
     * in flow, it would make the column taller and the translate would
     * push the icon up by half the label's height -- so an item showing state
     * would sit higher than a bare one beside it, at the same y. The label hangs
     * below instead, out of flow, and every icon lands on its own y.
     */
    .item > .label {
      position: absolute;
      top: calc(100% + 2px);
      left: 50%;
      transform: translateX(-50%);
      white-space: nowrap;
    }
    /* Label beside the badge instead of under it (issue #180). A reading under
       a badge grows in both directions at once and meets whatever is next to
       it; hung off one side it grows one way, which is what a row of devices
       along a wall needs.

       Vertically centred on the badge rather than baseline-aligned with it:
       the label is one line and the badge is a circle, so centres are what the
       eye actually pairs up. A label-only device sits beside an empty
       .badge-space instead (issue #308), so turning the badge off does not
       move the label or change which way it grows. */
    .item > .label.label-left,
    .item > .label.label-right {
      top: 50%;
      transform: translateY(-50%);
    }
    .item > .label.label-left {
      left: auto;
      right: calc(100% + 4px);
    }
    .item > .label.label-right {
      left: calc(100% + 4px);
    }
    /* Over the badge (the fourth side), mirroring below. */
    .item > .label.label-above {
      top: auto;
      bottom: calc(100% + 2px);
    }
    /* An auto label-only device's "below": centred on the empty badge
       footprint, which is the device's point — where an in-flow label-only
       label sits — so measuring it costs no change in what it looks like. */
    .item > .label.label-below.centred {
      top: 50%;
      transform: translate(-50%, -50%);
    }
    /* The badge's footprint with nothing in it: same box, border included, so
       a side label lands where it would beside a drawn badge. Not a tap
       target — it inherits the item's pointer-events: none. */
    .badge-space {
      border: var(--fp-skin-badge-border-width, 1.5px) solid transparent;
    }
    /* Label-only items (showIcon: false) labelled below have no badge to hang
       under, so the absolute label would drop to y + 2px on a zero-height
       item. Put it back in flow so it becomes the item's box and centers on
       (x, y) as before. */
    .label.inflow {
      position: static;
      transform: none;
    }
    .badge {
      position: relative; /* anchors the offline mark (issue #162) */
      width: 34px;
      height: 34px;
      border-radius: var(--fp-skin-badge-radius, 50%);
      background: var(--fp-skin-badge-bg, var(--card-background-color, #fff));
      border: var(--fp-skin-badge-border-width, 1.5px) solid
        var(--fp-skin-badge-border, var(--divider-color, #ccc));
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--fp-skin-text, var(--primary-text-color));
      box-shadow: var(--fp-skin-badge-shadow, 0 1px 3px rgba(0, 0, 0, 0.2));
    }
    /* The picture standing in for the icon (issue #420). It fills the badge
       inside its border and takes the badge's own corner radius, so it is a
       circle by default and a rounded square under a skin that squares the
       badge. Clipped on the image rather than with overflow on .badge, which
       would cut off the offline strike that overhangs it. Inert to the
       pointer, so a long press reaches hold_action rather than the browser's
       image menu, and a drag is never a native image drag. */
    .badge-picture {
      display: block;
      flex: none;
      width: 100%;
      height: 100%;
      border-radius: inherit;
      object-fit: cover;
      pointer-events: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    /* The reading standing in for the icon (issue #106). Inherits the badge's
       text color, so every rule that recolours a badge — active, --fp-state —
       carries the number with it and needs no counterpart here. The negative
       tracking buys back the width a 4-glyph reading like 1.2kW needs. */
    .badge-value {
      font-weight: 600;
      line-height: 1;
      letter-spacing: -0.02em;
      white-space: nowrap;
    }
    /*
     * --fp-active is the item's own activeColor (issue #79) when it sets one;
     * otherwise this falls through to the theme's active color, which is
     * exactly what every badge used before the option existed.
     */
    .item.on .badge {
      background: var(--fp-active, var(--fp-skin-active, var(--state-light-active-color, var(--state-active-color, #fdd835))));
      border-color: var(--fp-active, var(--fp-skin-active, var(--state-light-active-color, var(--state-active-color, #fdd835))));
      /* --fp-ink is contrastText's answer for a colour we could read; when the
         active colour came from the skin there is no per-item colour to read,
         so the skin states its own ink. A pastel badge under a dark Home
         Assistant theme would otherwise take that theme's near-white text. */
      color: var(--fp-ink, var(--fp-skin-active-ink, var(--text-primary-color, #212121)));
    }
    /* The off colour (issue #228). Its own class rather than a var() fallback
       on the base .badge rule, so a plan that never sets one emits nothing new
       and looks exactly as it did. Declared before .state-colored, which still
       wins — a threshold rule is the more specific statement. */
    .item.inactive-colored .badge {
      background: var(--fp-inactive);
      border-color: var(--fp-inactive);
      color: var(--fp-ink, var(--text-primary-color, #212121));
    }
    /* A resolved state colour paints the badge whatever the on/off state —
       thresholds exist for sensors, which are never "on". Declared *after* the
       .on rule (equal specificity) so state rules win over the active colour. */
    .item.state-colored .badge {
      background: var(--fp-state);
      border-color: var(--fp-state);
      color: var(--fp-ink, var(--text-primary-color, #212121));
    }

    /* ---- Offline devices (issue #162) ------------------------------------
       Until now a device whose entity had dropped out was drawn exactly like
       one that is simply switched off — a dead bulb and a bulb someone turned
       off were the same picture, and the plan gave that answer confidently.
       Chosen plan-wide, so the stage carries offline-dim / offline-strike /
       offline-none, exactly as it carries the press effect.

       Nothing here recolours the badge, and nothing needs to: an offline
       entity is never entityIsActive, so it has already fallen back to the
       resting badge. What is added is the *fading*, which says "we have no
       reading" rather than "the reading is off".

       That "already fallen back" is load-bearing, and issue #228 is the first
       thing that could have broken it: inactiveColor paints on exactly the
       not-active test an offline entity also fails. It is gated on this one
       too, in _renderItem — otherwise a dead device would be drawn in the
       loudest colour on the plan, and offline-none would make it identical to
       a device that really is shut.

       offline-none declares nothing at all, which is the point of it. */
    .offline-dim .item.offline {
      opacity: 0.45;
    }
    /* Strike sits a little brighter than a plain dim, so that the mark drawn
       across it still reads as red rather than as pink: the whole device is
       one composited group, so the mark fades with everything else. */
    .offline-strike .item.offline {
      opacity: 0.6;
    }
    /* The diagonal, drawn across the badge itself rather than the item, so it
       crosses out the icon and not the label hanging underneath. A little
       wider than the badge at each end, the way the "no" symbol overhangs. A
       device drawn as a bare ripple, or as a label with no badge at all, has
       nothing to cross and keeps the fade alone. */
    .offline-strike .item.offline .badge::after {
      content: "";
      position: absolute;
      left: -12%;
      right: -12%;
      top: 50%;
      height: 2px;
      margin-top: -1px;
      border-radius: 1px;
      /* Down to the right, the way every mdi "-off" glyph and the reporter's
         own mock-up draw it. */
      transform: rotate(45deg);
      background: var(--fp-offline-mark, var(--error-color, #db4437));
    }
    ha-icon {
      --mdc-icon-size: 22px;
    }
    /* Icon motion while the entity is active (issue #48). */
    ha-icon.anim-spin {
      animation: fp-icon-spin 2s linear infinite;
    }
    ha-icon.anim-pulse,
    .badge-fill.anim-pulse {
      animation: fp-icon-pulse 1.6s ease-in-out infinite;
    }
    @keyframes fp-icon-spin {
      from {
        transform: rotate(0deg);
      }
      to {
        transform: rotate(360deg);
      }
    }
    @keyframes fp-icon-pulse {
      0%,
      100% {
        opacity: 1;
      }
      50% {
        opacity: 0.4;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      ha-icon.anim-spin,
      ha-icon.anim-pulse,
      .badge-fill.anim-pulse {
        animation: none;
      }
    }
    .label {
      /* Positioning (out-of-flow anchor + inflow fallback) lives in the
         .item > .label rules above, from #41. */
      font-size: 12px;
      line-height: 1;
      padding: 1px 4px;
      border-radius: 4px;
      background: var(--fp-skin-badge-bg, var(--card-background-color, #fff));
      color: var(--fp-skin-text, var(--primary-text-color));
      white-space: nowrap;
    }
    .text {
      position: absolute;
      pointer-events: none;
      white-space: nowrap;
      font-weight: 500;
      line-height: 1;
      /* Keeps its own counter-scale (inline, see _renderText) in step with
         .plan-zoom's transition — same reasoning as .item's transform. */
      transition: transform 0.4s ease;
    }
    .area-label {
      position: absolute;
      pointer-events: none;
      white-space: nowrap;
      transform: translate(-50%, -50%) scale(var(--fp-inv-zoom, 1));
      /* Same lockstep-with-.plan-zoom reasoning as .item and .text above. */
      transition: transform 0.4s ease;
      font-weight: 600;
      /* The default size stays a normal rule so card-mod can still override it
         — room names had no config option before overlayScale landed, and this
         selector was the only way to change them. An area's own labelSize, and
         overlayScale: plan, come through as an inline style that wins over
         this. Keep in step with DEFAULT_AREA_LABEL_SIZE. */
      font-size: ${DEFAULT_AREA_LABEL_SIZE}px;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      line-height: 1;
      color: var(--fp-skin-text, var(--primary-text-color));
      opacity: 0.7;
      text-shadow:
        0 1px 2px var(--fp-skin-bg, var(--card-background-color, #fff)),
        0 -1px 2px var(--fp-skin-bg, var(--card-background-color, #fff));
    }
    .stack {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .stack-icon {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ripple {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ripple .ring {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      border: 2px solid var(--fp-ripple-color);
      opacity: 0;

      /* Keep only the angular slice the ring should travel along */
      -webkit-mask: conic-gradient(
        from calc(var(--fp-ripple-direction) * 1deg - var(--fp-ripple-width) * 1deg / 2),
        #000 0deg,
        #000 calc(var(--fp-ripple-width) * 1deg),
        transparent calc(var(--fp-ripple-width) * 1deg)
      );
      mask: conic-gradient(
        from calc(var(--fp-ripple-direction) * 1deg - var(--fp-ripple-width) * 1deg / 2),
        #000 0deg,
        #000 calc(var(--fp-ripple-width) * 1deg),
        transparent calc(var(--fp-ripple-width) * 1deg)
      );
    }
    .ripple.active .ring {
      animation: fp-ripple 1.8s ease-out infinite;
    }
    .ripple .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--fp-ripple-color);
      opacity: 0.4;
    }
    .ripple.active .dot {
      opacity: 0.9;
    }
    @keyframes fp-ripple {
      0% {
        transform: scale(0.15);
        opacity: 0.7;
      }
      100% {
        transform: scale(1);
        opacity: 0;
      }
    }
    /* === Tracker animations (live card). The zone outline is editor-only —
       renderTracker is called with editing:false here, so only the marker /
       line and ripples render. Movement transitions on the group's transform
       so the dot/triangle glides between sensor updates rather than jumping. === */
    .tracker-marker {
      transition: transform 0.4s ease-out;
    }
    .tracker-dot {
      animation: fp-tracker-pulse 1.4s ease-in-out infinite;
      transform-box: fill-box;
      transform-origin: center;
    }
    .tracker-ring {
      animation: fp-tracker-ring 2.2s ease-out infinite;
      opacity: 0;
    }
    .tracker-line {
      transition: transform 0.4s ease-out;
    }
    .tracker-line-stroke {
      opacity: 0.45;
      animation: fp-tracker-pulse 1.6s ease-in-out infinite;
    }
    .tracker-band {
      opacity: 0;
      animation: fp-tracker-band 2.2s ease-out infinite;
    }
    @keyframes fp-tracker-pulse {
      0%,
      100% {
        transform: scale(0.9);
        opacity: 0.7;
      }
      50% {
        transform: scale(1.1);
        opacity: 1;
      }
    }
    @keyframes fp-tracker-ring {
      0% {
        r: 0;
        opacity: 0.7;
      }
      100% {
        r: var(--fp-tracker-ring-max, 60px);
        opacity: 0;
      }
    }
    @keyframes fp-tracker-band {
      0% {
        opacity: 0.5;
        stroke-width: 1.5;
      }
      100% {
        opacity: 0;
        stroke-width: 14;
      }
    }
    .fp-info-panel {
      position: absolute;
      display: flex;
      flex-direction: column;
      transform: translate(-50%, -50%) scale(var(--fp-inv-zoom, 1));
      transition: transform 0.4s ease, opacity 0.2s ease, box-shadow 0.2s ease;
      pointer-events: auto;
      box-sizing: border-box;
      user-select: none;
      z-index: 10;
      /* The panel backgrounds below are dark whatever the HA theme or skin,
         so the text follows the panel, not the theme. Set both together. */
      color: var(--fp-panel-text, #fff);
      font-family: inherit;
      width: max-content;
      max-width: 280px;
      height: auto;
    }
    .fp-info-panel.clickable {
      cursor: pointer;
    }
    .fp-info-panel.clickable:hover {
      filter: brightness(1.1);
    }
    .fp-info-panel.card {
      background: var(--fp-panel-bg, var(--ha-card-background, var(--card-background-color, #fff)));
      color: var(--fp-panel-text, var(--primary-text-color, #212121));
      border: 1px solid var(--fp-panel-border, var(--ha-card-border-color, var(--divider-color, rgba(0, 0, 0, 0.12))));
      border-radius: var(--ha-card-border-radius, 12px);
      box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0, 0, 0, 0.12));
      padding: 8px 12px;
      min-width: 135px;
    }
    .fp-info-panel.minimal {
      background: var(--fp-panel-bg, rgba(17, 24, 39, 0.88));
      backdrop-filter: blur(8px);
      border: 1px solid var(--fp-panel-border, rgba(255, 255, 255, 0.15));
      border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
      padding: 8px 12px;
      min-width: 130px;
    }
    .fp-info-panel.hud {
      background: var(--fp-panel-bg, rgba(9, 23, 38, 0.94));
      border: 1px solid var(--fp-panel-accent, #00e5ff);
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5), 0 0 12px rgba(0, 229, 255, 0.2);
      clip-path: polygon(
        0 8px,
        8px 0,
        calc(100% - 8px) 0,
        100% 8px,
        100% calc(100% - 8px),
        calc(100% - 8px) 100%,
        8px 100%,
        0 calc(100% - 8px)
      );
      padding: 8px 12px;
      min-width: 140px;
    }
    .fp-info-panel.pill {
      display: inline-flex;
      flex-direction: row;
      align-items: center;
      gap: 10px;
      background: var(--fp-panel-bg, rgba(15, 23, 42, 0.9));
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      border: 1px solid var(--fp-panel-border, var(--fp-panel-accent, rgba(255, 255, 255, 0.15)));
      border-radius: 9999px;
      padding: 5px 14px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
      white-space: nowrap;
      min-width: 0;
      width: max-content;
      max-width: none;
    }
    .fp-info-panel.pill .fp-panel-header {
      display: inline-flex;
      align-items: center;
      justify-content: flex-start;
      gap: 6px;
      padding-bottom: 0;
      margin-bottom: 0;
      border-bottom: none;
      border-right: 1px solid var(--fp-panel-border, rgba(255, 255, 255, 0.15));
      padding-right: 10px;
      margin-right: 2px;
      flex-shrink: 0;
    }
    .fp-info-panel.pill .fp-panel-title {
      flex: initial;
      min-width: 0;
      max-width: none;
    }
    .fp-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding-bottom: 4px;
      margin-bottom: 4px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      min-width: 0;
    }
    .fp-info-panel.card .fp-panel-header {
      border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.08));
    }
    .fp-info-panel.card .fp-panel-title {
      color: var(--primary-text-color, inherit);
    }
    .fp-info-panel.card .fp-panel-metric-label {
      color: var(--secondary-text-color, inherit);
      opacity: 0.85;
    }
    .fp-info-panel.card .fp-panel-metric-value {
      color: var(--primary-text-color, inherit);
    }
    .fp-info-panel.hud .fp-panel-header {
      border-bottom: 1px solid var(--fp-panel-accent, rgba(0, 229, 255, 0.3));
    }
    /* One reading size for the whole panel (FloorInfoPanel.fontSize): every
       text in it is written as a multiple of its long-standing size, and with
       no --fp-panel-font-scale set — the default — that multiple is 1, so a
       panel without the option prints exactly as it always did. */
    .fp-panel-title {
      font-size: calc(11px * var(--fp-panel-font-scale, 1));
      font-weight: 600;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
      min-width: 0;
    }
    @keyframes fp-panel-pulse {
      0%, 100% {
        transform: scale(1);
        opacity: 0.95;
      }
      50% {
        transform: scale(1.25);
        opacity: 0.6;
      }
    }
    .fp-panel-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--fp-panel-accent, #00e5ff);
      box-shadow: 0 0 6px var(--fp-panel-accent, #00e5ff);
      animation: fp-panel-pulse 2.5s ease-in-out infinite;
      flex-shrink: 0;
    }
    @media (prefers-reduced-motion: reduce) {
      .fp-panel-status-dot {
        animation: none;
      }
    }
    .fp-panel-metrics {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      max-width: 100%;
    }
    .fp-info-panel.pill .fp-panel-metrics {
      display: inline-flex;
      flex-direction: row;
      align-items: center;
      gap: 10px;
      min-width: 0;
      max-width: none;
      flex-shrink: 0;
    }
    .fp-panel-metric-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: calc(11px * var(--fp-panel-font-scale, 1));
      min-width: 0;
      max-width: 100%;
    }
    .fp-info-panel.pill .fp-panel-metric-row {
      display: inline-flex;
      align-items: center;
      justify-content: flex-start;
      gap: 6px;
      min-width: 0;
      max-width: none;
      flex-shrink: 0;
    }
    .fp-info-panel.pill .fp-panel-metric-row:not(:last-child) {
      padding-right: 10px;
      border-right: 1px solid var(--fp-panel-border, rgba(255, 255, 255, 0.12));
    }
    .fp-info-panel.pill .fp-panel-metric-left {
      flex-shrink: 0;
      overflow: visible;
    }
    .fp-info-panel.pill .fp-panel-metric-label {
      max-width: none;
      overflow: visible;
    }
    .fp-info-panel.pill .fp-panel-metric-value {
      max-width: none;
      overflow: visible;
      flex-shrink: 0;
      margin-left: 0;
    }
    .fp-panel-metric-left {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow: hidden;
      min-width: 0;
      flex-shrink: 1;
    }
    .fp-panel-metric-left ha-icon {
      --mdc-icon-size: calc(13px * var(--fp-panel-font-scale, 1));
      color: var(--fp-panel-accent, currentColor);
      flex-shrink: 0;
    }
    .fp-panel-metric-label {
      font-size: calc(10px * var(--fp-panel-font-scale, 1));
      opacity: 0.8;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }
    .fp-panel-metric-value {
      font-weight: 600;
      font-size: calc(12px * var(--fp-panel-font-scale, 1));
      font-feature-settings: "tnum";
      white-space: nowrap;
      margin-left: auto;
      flex-shrink: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 65%;
    }
    .fp-panel-metric-value.unavailable {
      font-weight: 500;
      opacity: 0.65;
      font-size: calc(11px * var(--fp-panel-font-scale, 1));
      text-transform: capitalize;
    }
    .fp-panel-metric-unit {
      font-size: calc(9px * var(--fp-panel-font-scale, 1));
      font-weight: 500;
      opacity: 0.85;
      margin-left: 2px;
      white-space: nowrap;
    }
  `,
    lineArtStyles,
    viewControlStyles,
  ];
}

/**
 * The element name this card had before the Home Plan rename. Dashboards still
 * carrying `type: custom:easy-floorplan-card` keep loading: the old tag is
 * registered below as a subclass, so it inherits the card's behaviour and its
 * static hooks (config element, stub config, card size).
 */
class LegacyEasyFloorplanCard extends FloorplanCard {}

if (!customElements.get("easy-floorplan-card")) {
  customElements.define("easy-floorplan-card", LegacyEasyFloorplanCard);
}

declare global {
  interface HTMLElementTagNameMap {
    "home-plan-card": FloorplanCard;
    "easy-floorplan-card": FloorplanCard;
  }
}
