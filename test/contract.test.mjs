import assert from "node:assert/strict";
import test from "node:test";
import {
  createFamiliarCallScene,
  createSceneEventEmitter,
  validateSceneManifest,
  validateSceneMutations,
} from "../src/index.mjs";

test("the familiar-call scene satisfies the strict contract", () => {
  const scene = createFamiliarCallScene();
  assert.equal(validateSceneManifest(scene), scene);
  assert.equal(scene.sources.length, 2);
  assert.ok(scene.layers.some((layer) => layer.id === "local-video"));
});

test("unknown execution fields fail closed", () => {
  const scene = { ...createFamiliarCallScene(), filterComplex: "unsupported-filter" };
  assert.throws(() => validateSceneManifest(scene), /unknown properties: filterComplex/);
});

test("screen bounds and mutation types fail closed", () => {
  const bounds = structuredClone(createFamiliarCallScene());
  bounds.layers[0].frame.width = 961;
  assert.throws(() => validateSceneManifest(bounds), /inside the canvas|integer from 1 to 960/);
  const mutation = structuredClone(createFamiliarCallScene());
  mutation.timeline[0].mutations[0] = { layerId: "remote-video", property: "content", value: "unsafe" };
  assert.throws(() => validateSceneManifest(mutation), /content may only update a text layer/);
});

test("text and numeric safety constraints fail closed", () => {
  const markup = structuredClone(createFamiliarCallScene());
  markup.layers.find((layer) => layer.id === "title").content = "<b>unsafe</b>";
  assert.throws(() => validateSceneManifest(markup), /plain text/);

  const nonFinite = structuredClone(createFamiliarCallScene());
  nonFinite.layers.find((layer) => layer.id === "local-frame").opacity = Number.NaN;
  assert.throws(() => validateSceneManifest(nonFinite), /must be from 0 to 1/);
});

test("scene events accept only bounded declarative mutations", () => {
  assert.deepEqual(
    validateSceneMutations([{ layerId: "mic-label", property: "content", value: "MUTED" }]),
    [{ layerId: "mic-label", property: "content", value: "MUTED" }],
  );
  assert.throws(
    () => validateSceneMutations([{ layerId: "mic-label", property: "content", value: "<script>" }]),
    /plain text/,
  );
  assert.throws(
    () => validateSceneMutations([{ layerId: "mic-label", property: "style", value: "display:none" }]),
    /must be one of/,
  );
});

test("a failed event retries with the same sequence and idempotency key", async () => {
  const attempts = [];
  const emitter = createSceneEventEmitter({
    namespace: "test-event",
    now: () => 1234,
    send: async (event) => {
      attempts.push(structuredClone(event));
      if (attempts.length === 1) throw new Error("temporary failure");
      return { accepted: true };
    },
  });
  await assert.rejects(
    emitter.emit([{ layerId: "mic-label", property: "content", value: "MUTED" }]),
    /temporary failure/,
  );
  assert.equal(emitter.getPending().sequence, 1);
  await emitter.retryPending();
  assert.deepEqual(attempts[1], attempts[0]);
  assert.equal(emitter.getPending(), null);
});

test("event delivery passes an isolated bounded payload", async () => {
  let sent;
  const emitter = createSceneEventEmitter({
    namespace: "isolated-event",
    send: async (event) => {
      sent = event;
      event.mutations[0].value = "mutated-by-transport";
      return { accepted: true };
    },
  });
  await emitter.emit([{ layerId: "mic-label", property: "content", value: "MUTED" }]);
  assert.equal(sent.mutations[0].value, "mutated-by-transport");
  assert.equal(emitter.getPending(), null);
});

test("the package name leads to the same functions as the file", async () => {
  const [byName, byFile] = await Promise.all([
    import("@mediasfu/custom-ui-recording-scene"),
    import("../src/index.mjs"),
  ]);
  assert.deepEqual({ ...byName }, { ...byFile });
});
