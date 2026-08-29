import {
  createFamiliarCallScene,
  createSceneEventEmitter,
} from "../../src/index.mjs";

export function createRecordingConfig() {
  return {
    enabled: true,
    scene: createFamiliarCallScene(),
  };
}

export function createAuthenticatedEmitter(send) {
  return createSceneEventEmitter({ send });
}
