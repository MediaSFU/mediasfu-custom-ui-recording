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
export type SceneMutation = {
    layerId: string;
    property: "visible";
    value: boolean;
} | {
    layerId: string;
    property: "content";
    value: string;
} | {
    layerId: string;
    property: "fill";
    value: SceneColor;
} | {
    layerId: string;
    property: "opacity";
    value: number;
};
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
/** Checks a scene and returns it. Throws a `TypeError` that names the first wrong field. */
export declare function validateSceneManifest(scene: unknown): SceneManifest;
/** A finished two-person call scene to start from. */
export declare function createFamiliarCallScene(): SceneManifest;
/** Checks changes before they are sent, and returns them. */
export declare function validateSceneMutations(mutations: unknown): SceneMutation[];
/** Sends changes one after the other, and repeats a lost one without applying it twice. */
export declare function createSceneEventEmitter<Result>({ send, now, namespace, }: SceneEventEmitterOptions<Result>): SceneEventEmitter<Result>;
export {};
