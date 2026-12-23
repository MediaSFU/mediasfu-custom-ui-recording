// Read by `npm run typecheck`, never run: what TypeScript has to accept and refuse, by package name.
import {
  createFamiliarCallScene,
  createSceneEventEmitter,
  validateSceneManifest,
  type CustomUiRecording,
  type SceneLayer,
  type SceneManifest,
} from "@mediasfu/custom-ui-recording-scene";

const scene: SceneManifest = validateSceneManifest(JSON.parse("{}"));
export const recording: CustomUiRecording = { enabled: true, scene };

const emitter = createSceneEventEmitter({ send: async (event) => ({ accepted: event.sequence }) });
export const accepted: number = (await emitter.emit([{ layerId: "title", property: "visible", value: false }])).accepted;

// @ts-expect-error opacity is a number
await emitter.emit([{ layerId: "scrim", property: "opacity", value: "0.5" }]);
// @ts-expect-error there is no such property
await emitter.emit([{ layerId: "scrim", property: "style", value: "none" }]);
// @ts-expect-error a colour starts with #
await emitter.emit([{ layerId: "scrim", property: "fill", value: "red" }]);

export function label(layer: SceneLayer): string {
  if (layer.type === "text") return layer.content;
  // @ts-expect-error only text layers have content
  return layer.content ?? createFamiliarCallScene().sceneId;
}
