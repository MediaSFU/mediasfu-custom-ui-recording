// index.mts is the source. index.mjs and index.d.mts are made from it with `npm run build`; edit only index.mts.

/** `#RRGGBB` or `#RRGGBBAA`. Checked when the scene is validated. */
export type SceneColor = `#${string}`;

export interface SceneFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SceneCanvas {
  /** 320 to 3840 */
  width: number;
  /** 180 to 2160 */
  height: number;
  /** 1 to 60 */
  fps: number;
  /** 1 second to 4 hours */
  durationMs: number;
  background: SceneColor;
}

export interface SceneSource {
  id: string;
  kind: "video";
  role: "remote-camera" | "local-camera" | "screen";
  label: string;
}

interface SceneLayerBase {
  id: string;
  /** 0 to 1000, higher is in front */
  zIndex: number;
  frame: SceneFrame;
  visible: boolean;
}

export interface SceneVideoLayer extends SceneLayerBase {
  type: "video";
  sourceId: string;
  fit: "cover" | "contain";
  cornerRadius: number;
  mirror: boolean;
  tint: SceneColor;
}

export interface SceneShapeLayer extends SceneLayerBase {
  type: "shape";
  shape: "rectangle" | "circle";
  fill: SceneColor;
  stroke: SceneColor;
  strokeWidth: number;
  cornerRadius: number;
  /** 0 to 1 */
  opacity: number;
}

export interface SceneTextLayer extends SceneLayerBase {
  type: "text";
  content: string;
  color: SceneColor;
  fontSize: number;
  weight: number;
  align: "left" | "center" | "right";
  maxLines: number;
}

export type SceneLayer = SceneVideoLayer | SceneShapeLayer | SceneTextLayer;

/** One change to one layer. */
export type SceneMutation =
  | { layerId: string; property: "visible"; value: boolean }
  | { layerId: string; property: "content"; value: string }
  | { layerId: string; property: "fill"; value: SceneColor }
  | { layerId: string; property: "opacity"; value: number };

export interface SceneTimelineEvent {
  atMs: number;
  mutations: SceneMutation[];
}

export interface SceneManifest {
  schemaVersion: "mediasfu.custom-ui-scene/v1";
  sceneId: string;
  canvas: SceneCanvas;
  sources: SceneSource[];
  layers: SceneLayer[];
  timeline: SceneTimelineEvent[];
}

/** What your server passes on when it starts the recording. */
export interface CustomUiRecording {
  enabled: boolean;
  scene: SceneManifest;
}

/** One numbered change. A repeat carries the same `sequence` and `idempotencyKey`. */
export interface SceneEvent {
  sequence: number;
  idempotencyKey: string;
  clientAtMs: number;
  mutations: SceneMutation[];
}

export interface SceneEventEmitterOptions<Result> {
  /** Sends one event to your backend. Throw or reject when it wasn't accepted. */
  send: (event: SceneEvent) => Result | Promise<Result>;
  now?: () => number;
  /** Start of every idempotency key: 2 to 64 small letters, digits, dots, dashes or underscores. */
  namespace?: string;
}

export interface SceneEventEmitter<Result> {
  emit(mutations: SceneMutation[]): Promise<Result>;
  /** Sends the event that wasn't accepted again. Resolves to `null` when there is none. */
  retryPending(): Promise<Result | null>;
  getPending(): SceneEvent | null;
}

const SCHEMA_VERSION = "mediasfu.custom-ui-scene/v1";
const ID = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const COLOR = /^#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?$/;
const ROOT_KEYS = ["schemaVersion", "sceneId", "canvas", "sources", "layers", "timeline"];
const BASE_LAYER_KEYS = ["id", "type", "zIndex", "frame", "visible"];
const TYPE_KEYS = {
  video: [...BASE_LAYER_KEYS, "sourceId", "fit", "cornerRadius", "mirror", "tint"],
  shape: [...BASE_LAYER_KEYS, "shape", "fill", "stroke", "strokeWidth", "cornerRadius", "opacity"],
  text: [...BASE_LAYER_KEYS, "content", "color", "fontSize", "weight", "align", "maxLines"],
};

type UnknownRecord = Record<string, unknown>;

function fail(path: string, message: string): never {
  throw new TypeError(`${path}: ${message}`);
}

function exactObject(value: unknown, keys: readonly string[], path: string): asserts value is UnknownRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(path, "must be an object");
  const unknown = Object.keys(value).filter((key) => !keys.includes(key));
  const missing = keys.filter((key) => !(key in value));
  if (unknown.length) fail(path, `unknown properties: ${unknown.join(", ")}`);
  if (missing.length) fail(path, `missing properties: ${missing.join(", ")}`);
}

function integer(value: unknown, min: number, max: number, path: string): asserts value is number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    fail(path, `must be an integer from ${min} to ${max}`);
  }
}

function oneOf<const Allowed extends string>(value: unknown, allowed: readonly Allowed[], path: string): asserts value is Allowed {
  if (!(allowed as readonly unknown[]).includes(value)) fail(path, `must be one of ${allowed.join(", ")}`);
}

function color(value: unknown, path: string): asserts value is SceneColor {
  if (typeof value !== "string" || !COLOR.test(value)) fail(path, "must be #RRGGBB or #RRGGBBAA");
}

function plainText(value: unknown, maxLength: number, path: string): asserts value is string {
  if (
    typeof value !== "string" ||
    value.length > maxLength ||
    /[<>\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)
  ) {
    fail(path, `must be plain text of at most ${maxLength} characters`);
  }
}

// `test` turns its argument into text, exactly as it did before the types came.
const isId = (value: unknown): value is string => ID.test(value as string);
const isFraction = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;

function validateFrame(frame: unknown, canvas: { width: number; height: number }, path: string): void {
  exactObject(frame, ["x", "y", "width", "height"], path);
  integer(frame.x, 0, canvas.width - 1, `${path}.x`);
  integer(frame.y, 0, canvas.height - 1, `${path}.y`);
  integer(frame.width, 1, canvas.width, `${path}.width`);
  integer(frame.height, 1, canvas.height, `${path}.height`);
  if (frame.x + frame.width > canvas.width || frame.y + frame.height > canvas.height) {
    fail(path, "must fit inside the canvas");
  }
}

/** Checks a scene and returns it. Throws a `TypeError` that names the first wrong field. */
export function validateSceneManifest(scene: unknown): SceneManifest {
  exactObject(scene, ROOT_KEYS, "scene");
  if (scene.schemaVersion !== SCHEMA_VERSION) fail("scene.schemaVersion", `must equal ${SCHEMA_VERSION}`);
  if (typeof scene.sceneId !== "string" || !ID.test(scene.sceneId)) fail("scene.sceneId", "has an invalid id");

  exactObject(scene.canvas, ["width", "height", "fps", "durationMs", "background"], "scene.canvas");
  const { width, height, fps, durationMs, background } = scene.canvas;
  integer(width, 320, 3840, "scene.canvas.width");
  integer(height, 180, 2160, "scene.canvas.height");
  integer(fps, 1, 60, "scene.canvas.fps");
  integer(durationMs, 1000, 14_400_000, "scene.canvas.durationMs");
  color(background, "scene.canvas.background");
  const canvas = { width, height };

  if (!Array.isArray(scene.sources) || scene.sources.length < 1 || scene.sources.length > 16) {
    fail("scene.sources", "must contain 1 to 16 sources");
  }
  const sourceIds = new Set<unknown>();
  scene.sources.forEach((source: unknown, index: number) => {
    const path = `scene.sources[${index}]`;
    exactObject(source, ["id", "kind", "role", "label"], path);
    if (!isId(source.id) || sourceIds.has(source.id)) fail(`${path}.id`, "must be a unique safe id");
    sourceIds.add(source.id);
    if (source.kind !== "video") fail(`${path}.kind`, "must equal video");
    oneOf(source.role, ["remote-camera", "local-camera", "screen"], `${path}.role`);
    plainText(source.label, 64, `${path}.label`);
    if (source.label.length < 1) fail(`${path}.label`, "must contain at least 1 character");
  });

  if (!Array.isArray(scene.layers) || scene.layers.length < 1 || scene.layers.length > 64) {
    fail("scene.layers", "must contain 1 to 64 layers");
  }
  const layers = new Map<unknown, UnknownRecord>();
  scene.layers.forEach((layer: unknown, index: number) => {
    const path = `scene.layers[${index}]`;
    const type = (layer as { type?: unknown } | null | undefined)?.type;
    oneOf(type, ["video", "shape", "text"], `${path}.type`);
    exactObject(layer, TYPE_KEYS[type], path);
    if (!isId(layer.id) || layers.has(layer.id)) fail(`${path}.id`, "must be a unique safe id");
    layers.set(layer.id, layer);
    integer(layer.zIndex, 0, 1000, `${path}.zIndex`);
    validateFrame(layer.frame, canvas, `${path}.frame`);
    if (typeof layer.visible !== "boolean") fail(`${path}.visible`, "must be boolean");
    if (type === "video") {
      if (!sourceIds.has(layer.sourceId)) fail(`${path}.sourceId`, "must reference a declared source");
      oneOf(layer.fit, ["cover", "contain"], `${path}.fit`);
      integer(layer.cornerRadius, 0, 160, `${path}.cornerRadius`);
      if (typeof layer.mirror !== "boolean") fail(`${path}.mirror`, "must be boolean");
      color(layer.tint, `${path}.tint`);
    } else if (type === "shape") {
      oneOf(layer.shape, ["rectangle", "circle"], `${path}.shape`);
      color(layer.fill, `${path}.fill`);
      color(layer.stroke, `${path}.stroke`);
      integer(layer.strokeWidth, 0, 32, `${path}.strokeWidth`);
      integer(layer.cornerRadius, 0, 160, `${path}.cornerRadius`);
      if (!isFraction(layer.opacity)) fail(`${path}.opacity`, "must be from 0 to 1");
    } else {
      plainText(layer.content, 512, `${path}.content`);
      color(layer.color, `${path}.color`);
      integer(layer.fontSize, 8, 160, `${path}.fontSize`);
      integer(layer.weight, 100, 900, `${path}.weight`);
      oneOf(layer.align, ["left", "center", "right"], `${path}.align`);
      integer(layer.maxLines, 1, 8, `${path}.maxLines`);
    }
  });

  if (!Array.isArray(scene.timeline) || scene.timeline.length > 4096) fail("scene.timeline", "must be an array with at most 4096 events");
  let previousAt = -1;
  scene.timeline.forEach((event: unknown, eventIndex: number) => {
    const path = `scene.timeline[${eventIndex}]`;
    exactObject(event, ["atMs", "mutations"], path);
    integer(event.atMs, 0, durationMs, `${path}.atMs`);
    if (event.atMs < previousAt) fail(`${path}.atMs`, "must be ordered");
    previousAt = event.atMs;
    if (!Array.isArray(event.mutations) || event.mutations.length < 1 || event.mutations.length > 32) fail(`${path}.mutations`, "must contain 1 to 32 mutations");
    event.mutations.forEach((mutation: unknown, mutationIndex: number) => {
      const mutationPath = `${path}.mutations[${mutationIndex}]`;
      exactObject(mutation, ["layerId", "property", "value"], mutationPath);
      const layer = layers.get(mutation.layerId);
      if (!layer) fail(`${mutationPath}.layerId`, "must reference a declared layer");
      oneOf(mutation.property, ["visible", "content", "fill", "opacity"], `${mutationPath}.property`);
      if (mutation.property === "visible" && typeof mutation.value !== "boolean") fail(`${mutationPath}.value`, "must be boolean");
      if (mutation.property === "content" && (layer.type !== "text" || typeof mutation.value !== "string")) fail(mutationPath, "content may only update a text layer");
      if (mutation.property === "content" && layer.type === "text") plainText(mutation.value, 512, `${mutationPath}.value`);
      if (mutation.property === "fill" && (layer.type !== "shape" || typeof mutation.value !== "string" || !COLOR.test(mutation.value))) fail(mutationPath, "fill may only update a shape with a color");
      if (mutation.property === "opacity" && (layer.type !== "shape" || !isFraction(mutation.value))) fail(mutationPath, "opacity may only update a shape from 0 to 1");
    });
  });
  // Every field has been checked above.
  return scene as unknown as SceneManifest;
}

/** A finished two-person call scene to start from. */
export function createFamiliarCallScene(): SceneManifest {
  return validateSceneManifest({
    schemaVersion: SCHEMA_VERSION,
    sceneId: "familiar-call-v1",
    canvas: { width: 960, height: 540, fps: 15, durationMs: 3000, background: "#071713" },
    sources: [
      { id: "remote-camera", kind: "video", role: "remote-camera", label: "Guest" },
      { id: "local-camera", kind: "video", role: "local-camera", label: "You" },
    ],
    layers: [
      { id: "remote-video", type: "video", zIndex: 0, frame: { x: 0, y: 0, width: 960, height: 540 }, visible: true, sourceId: "remote-camera", fit: "cover", cornerRadius: 0, mirror: false, tint: "#04120B44" },
      { id: "top-scrim", type: "shape", zIndex: 10, frame: { x: 0, y: 0, width: 960, height: 104 }, visible: true, shape: "rectangle", fill: "#03110CCC", stroke: "#03110C00", strokeWidth: 0, cornerRadius: 0, opacity: 0.86 },
      { id: "title", type: "text", zIndex: 12, frame: { x: 44, y: 26, width: 420, height: 38 }, visible: true, content: "GUEST", color: "#FFFFFF", fontSize: 28, weight: 900, align: "left", maxLines: 1 },
      { id: "call-timer", type: "text", zIndex: 12, frame: { x: 744, y: 34, width: 164, height: 28 }, visible: true, content: "00:00", color: "#E9FFF1", fontSize: 20, weight: 800, align: "right", maxLines: 1 },
      { id: "local-frame", type: "shape", zIndex: 18, frame: { x: 722, y: 126, width: 198, height: 126 }, visible: true, shape: "rectangle", fill: "#0A2C21", stroke: "#8CD8AA", strokeWidth: 3, cornerRadius: 22, opacity: 1 },
      { id: "local-video", type: "video", zIndex: 19, frame: { x: 729, y: 133, width: 184, height: 112 }, visible: true, sourceId: "local-camera", fit: "cover", cornerRadius: 16, mirror: true, tint: "#00000000" },
      { id: "bottom-scrim", type: "shape", zIndex: 30, frame: { x: 0, y: 414, width: 960, height: 126 }, visible: true, shape: "rectangle", fill: "#03110CDD", stroke: "#03110C00", strokeWidth: 0, cornerRadius: 0, opacity: 0.9 },
      { id: "mic-control", type: "shape", zIndex: 32, frame: { x: 411, y: 442, width: 66, height: 66 }, visible: true, shape: "circle", fill: "#183B35", stroke: "#2D6258", strokeWidth: 2, cornerRadius: 33, opacity: 1 },
      { id: "mic-label", type: "text", zIndex: 34, frame: { x: 411, y: 465, width: 66, height: 20 }, visible: true, content: "MIC", color: "#FFFFFF", fontSize: 12, weight: 900, align: "center", maxLines: 1 },
    ],
    timeline: [
      { atMs: 1000, mutations: [{ layerId: "call-timer", property: "content", value: "00:01" }] },
      { atMs: 1600, mutations: [{ layerId: "mic-control", property: "fill", value: "#D9485F" }, { layerId: "mic-label", property: "content", value: "MUTED" }] },
      { atMs: 2000, mutations: [{ layerId: "call-timer", property: "content", value: "00:02" }] },
    ],
  });
}

/** Checks changes before they are sent, and returns them. */
export function validateSceneMutations(mutations: unknown): SceneMutation[] {
  if (!Array.isArray(mutations) || mutations.length < 1 || mutations.length > 32) {
    fail("mutations", "must contain 1 to 32 mutations");
  }
  mutations.forEach((mutation: unknown, mutationIndex: number) => {
    const path = `mutations[${mutationIndex}]`;
    exactObject(mutation, ["layerId", "property", "value"], path);
    if (typeof mutation.layerId !== "string" || !ID.test(mutation.layerId)) {
      fail(`${path}.layerId`, "must be a safe layer id");
    }
    oneOf(mutation.property, ["visible", "content", "fill", "opacity"], `${path}.property`);
    if (mutation.property === "visible" && typeof mutation.value !== "boolean") {
      fail(`${path}.value`, "visible must be boolean");
    }
    if (mutation.property === "content") plainText(mutation.value, 512, `${path}.value`);
    if (mutation.property === "fill") color(mutation.value, `${path}.value`);
    if (mutation.property === "opacity" && !isFraction(mutation.value)) {
      fail(`${path}.value`, "opacity must be from 0 to 1");
    }
  });
  return mutations as SceneMutation[];
}

/** Sends changes one after the other, and repeats a lost one without applying it twice. */
export function createSceneEventEmitter<Result>({
  send,
  now = () => Date.now(),
  namespace = `scene-${Date.now().toString(36)}`,
}: SceneEventEmitterOptions<Result>): SceneEventEmitter<Result> {
  if (typeof send !== "function") throw new TypeError("send must be a function");
  if (typeof namespace !== "string" || !ID.test(namespace)) throw new TypeError("namespace must be a safe id");
  let nextSequence = 1;
  let pending: SceneEvent | null = null;
  async function deliver(event: SceneEvent): Promise<Result> {
    const accepted = await send(structuredClone(event));
    nextSequence += 1;
    pending = null;
    return accepted;
  }
  return {
    async emit(mutations) {
      if (pending) throw new Error("retry the pending event before emitting another event");
      validateSceneMutations(mutations);
      pending = {
        sequence: nextSequence,
        idempotencyKey: `${namespace}-${String(nextSequence).padStart(6, "0")}`,
        clientAtMs: now(),
        mutations: structuredClone(mutations),
      };
      return deliver(pending);
    },
    retryPending() {
      return pending ? deliver(pending) : Promise.resolve(null);
    },
    getPending() {
      return pending ? structuredClone(pending) : null;
    },
  };
}
