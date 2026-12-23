import {
  createFamiliarCallScene,
  createSceneEventEmitter,
  type CustomUiRecording,
  type SceneEvent,
  type SceneEventEmitter,
} from "../../src/index.mjs";

export function createRecordingConfig(): CustomUiRecording {
  return {
    enabled: true,
    scene: createFamiliarCallScene(),
  };
}

/** `send` posts one event to your own backend, with the signed-in user's session. */
export function createAuthenticatedEmitter<Result>(
  send: (event: SceneEvent) => Promise<Result>,
): SceneEventEmitter<Result> {
  return createSceneEventEmitter({ send });
}
