// index.mts is the source. index.mjs and index.d.mts are made from it with `npm run build`; edit only index.mts.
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
function fail(path, message) {
    throw new TypeError(`${path}: ${message}`);
}
function exactObject(value, keys, path) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        fail(path, "must be an object");
    const unknown = Object.keys(value).filter((key) => !keys.includes(key));
    const missing = keys.filter((key) => !(key in value));
    if (unknown.length)
        fail(path, `unknown properties: ${unknown.join(", ")}`);
    if (missing.length)
        fail(path, `missing properties: ${missing.join(", ")}`);
}
function integer(value, min, max, path) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
        fail(path, `must be an integer from ${min} to ${max}`);
    }
}
function oneOf(value, allowed, path) {
    if (!allowed.includes(value))
        fail(path, `must be one of ${allowed.join(", ")}`);
}
function color(value, path) {
    if (typeof value !== "string" || !COLOR.test(value))
        fail(path, "must be #RRGGBB or #RRGGBBAA");
}
function plainText(value, maxLength, path) {
    if (typeof value !== "string" ||
        value.length > maxLength ||
        /[<>\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) {
        fail(path, `must be plain text of at most ${maxLength} characters`);
    }
}
// `test` turns its argument into text, exactly as it did before the types came.
const isId = (value) => ID.test(value);
const isFraction = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
function validateFrame(frame, canvas, path) {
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
export function validateSceneManifest(scene) {
    exactObject(scene, ROOT_KEYS, "scene");
    if (scene.schemaVersion !== SCHEMA_VERSION)
        fail("scene.schemaVersion", `must equal ${SCHEMA_VERSION}`);
    if (typeof scene.sceneId !== "string" || !ID.test(scene.sceneId))
        fail("scene.sceneId", "has an invalid id");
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
    const sourceIds = new Set();
    scene.sources.forEach((source, index) => {
        const path = `scene.sources[${index}]`;
        exactObject(source, ["id", "kind", "role", "label"], path);
        if (!isId(source.id) || sourceIds.has(source.id))
            fail(`${path}.id`, "must be a unique safe id");
        sourceIds.add(source.id);
        if (source.kind !== "video")
            fail(`${path}.kind`, "must equal video");
        oneOf(source.role, ["remote-camera", "local-camera", "screen"], `${path}.role`);
        plainText(source.label, 64, `${path}.label`);
        if (source.label.length < 1)
            fail(`${path}.label`, "must contain at least 1 character");
    });
    if (!Array.isArray(scene.layers) || scene.layers.length < 1 || scene.layers.length > 64) {
        fail("scene.layers", "must contain 1 to 64 layers");
    }
    const layers = new Map();
    scene.layers.forEach((layer, index) => {
        const path = `scene.layers[${index}]`;
        const type = layer?.type;
        oneOf(type, ["video", "shape", "text"], `${path}.type`);
        exactObject(layer, TYPE_KEYS[type], path);
        if (!isId(layer.id) || layers.has(layer.id))
            fail(`${path}.id`, "must be a unique safe id");
        layers.set(layer.id, layer);
        integer(layer.zIndex, 0, 1000, `${path}.zIndex`);
        validateFrame(layer.frame, canvas, `${path}.frame`);
        if (typeof layer.visible !== "boolean")
            fail(`${path}.visible`, "must be boolean");
        if (type === "video") {
            if (!sourceIds.has(layer.sourceId))
                fail(`${path}.sourceId`, "must reference a declared source");
            oneOf(layer.fit, ["cover", "contain"], `${path}.fit`);
            integer(layer.cornerRadius, 0, 160, `${path}.cornerRadius`);
            if (typeof layer.mirror !== "boolean")
                fail(`${path}.mirror`, "must be boolean");
            color(layer.tint, `${path}.tint`);
        }
        else if (type === "shape") {
            oneOf(layer.shape, ["rectangle", "circle"], `${path}.shape`);
            color(layer.fill, `${path}.fill`);
            color(layer.stroke, `${path}.stroke`);
            integer(layer.strokeWidth, 0, 32, `${path}.strokeWidth`);
            integer(layer.cornerRadius, 0, 160, `${path}.cornerRadius`);
            if (!isFraction(layer.opacity))
                fail(`${path}.opacity`, "must be from 0 to 1");
        }
        else {
            plainText(layer.content, 512, `${path}.content`);
            color(layer.color, `${path}.color`);
            integer(layer.fontSize, 8, 160, `${path}.fontSize`);
            integer(layer.weight, 100, 900, `${path}.weight`);
            oneOf(layer.align, ["left", "center", "right"], `${path}.align`);
            integer(layer.maxLines, 1, 8, `${path}.maxLines`);
        }
    });
    if (!Array.isArray(scene.timeline) || scene.timeline.length > 4096)
        fail("scene.timeline", "must be an array with at most 4096 events");
    let previousAt = -1;
    scene.timeline.forEach((event, eventIndex) => {
        const path = `scene.timeline[${eventIndex}]`;
        exactObject(event, ["atMs", "mutations"], path);
        integer(event.atMs, 0, durationMs, `${path}.atMs`);
        if (event.atMs < previousAt)
            fail(`${path}.atMs`, "must be ordered");
        previousAt = event.atMs;
        if (!Array.isArray(event.mutations) || event.mutations.length < 1 || event.mutations.length > 32)
            fail(`${path}.mutations`, "must contain 1 to 32 mutations");
        event.mutations.forEach((mutation, mutationIndex) => {
            const mutationPath = `${path}.mutations[${mutationIndex}]`;
            exactObject(mutation, ["layerId", "property", "value"], mutationPath);
            const layer = layers.get(mutation.layerId);
            if (!layer)
                fail(`${mutationPath}.layerId`, "must reference a declared layer");
            oneOf(mutation.property, ["visible", "content", "fill", "opacity"], `${mutationPath}.property`);
            if (mutation.property === "visible" && typeof mutation.value !== "boolean")
                fail(`${mutationPath}.value`, "must be boolean");
            if (mutation.property === "content" && (layer.type !== "text" || typeof mutation.value !== "string"))
                fail(mutationPath, "content may only update a text layer");
            if (mutation.property === "content" && layer.type === "text")
                plainText(mutation.value, 512, `${mutationPath}.value`);
            if (mutation.property === "fill" && (layer.type !== "shape" || typeof mutation.value !== "string" || !COLOR.test(mutation.value)))
                fail(mutationPath, "fill may only update a shape with a color");
            if (mutation.property === "opacity" && (layer.type !== "shape" || !isFraction(mutation.value)))
                fail(mutationPath, "opacity may only update a shape from 0 to 1");
        });
    });
    // Every field has been checked above.
    return scene;
}
/** A finished two-person call scene to start from. */
export function createFamiliarCallScene() {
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
export function validateSceneMutations(mutations) {
    if (!Array.isArray(mutations) || mutations.length < 1 || mutations.length > 32) {
        fail("mutations", "must contain 1 to 32 mutations");
    }
    mutations.forEach((mutation, mutationIndex) => {
        const path = `mutations[${mutationIndex}]`;
        exactObject(mutation, ["layerId", "property", "value"], path);
        if (typeof mutation.layerId !== "string" || !ID.test(mutation.layerId)) {
            fail(`${path}.layerId`, "must be a safe layer id");
        }
        oneOf(mutation.property, ["visible", "content", "fill", "opacity"], `${path}.property`);
        if (mutation.property === "visible" && typeof mutation.value !== "boolean") {
            fail(`${path}.value`, "visible must be boolean");
        }
        if (mutation.property === "content")
            plainText(mutation.value, 512, `${path}.value`);
        if (mutation.property === "fill")
            color(mutation.value, `${path}.value`);
        if (mutation.property === "opacity" && !isFraction(mutation.value)) {
            fail(`${path}.value`, "opacity must be from 0 to 1");
        }
    });
    return mutations;
}
/** Sends changes one after the other, and repeats a lost one without applying it twice. */
export function createSceneEventEmitter({ send, now = () => Date.now(), namespace = `scene-${Date.now().toString(36)}`, }) {
    if (typeof send !== "function")
        throw new TypeError("send must be a function");
    if (typeof namespace !== "string" || !ID.test(namespace))
        throw new TypeError("namespace must be a safe id");
    let nextSequence = 1;
    let pending = null;
    async function deliver(event) {
        const accepted = await send(structuredClone(event));
        nextSequence += 1;
        pending = null;
        return accepted;
    }
    return {
        async emit(mutations) {
            if (pending)
                throw new Error("retry the pending event before emitting another event");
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
