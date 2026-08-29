# MediaSFU Custom UI Recording

Record the interface your users experienced—not a generic participant grid.

This reference project provides the portable `mediasfu.custom-ui-scene/v1`
contract, a dependency-free JavaScript validator, retry-safe scene updates, and
JavaScript and Flutter examples. Use it to describe recording layouts for
support calls, classrooms, live auctions, watch parties, telehealth sessions,
broadcast control rooms, and other MediaSFU experiences.

[Read the complete integration guide](https://mediasfu.com/docs/usage/custom-recording-scenes/) ·
[Explore MediaSFU documentation](https://mediasfu.com/docs/) ·
[Get MediaSFU API access](https://mediasfu.com/)

## What this project solves

React DOM, Flutter widgets, native views, and Unity scenes cannot be serialized
into one reliable recording format. This contract describes the intended
result instead:

- a bounded recording canvas;
- logical room-media sources such as `remote-camera`, `local-camera`, and
  `screen`;
- allowlisted video, shape, and text layers;
- ordered visual changes for visibility, text, fill, and opacity; and
- server-owned media binding and standard H.264/AAC MP4 publication.

Your app can therefore own its interface while MediaSFU records a predictable
cross-platform composition.

## Choose the right recording path

| Requirement | Recommended path |
| --- | --- |
| Record a standard MediaSFU room layout | Use the SDK's normal recording controls |
| Record an app-owned layout across platforms | Use this declarative scene contract |
| Capture the exact pixels of an arbitrary UI | Use an explicitly consented screen or pixel source |

Custom scenes describe a composition. They do not capture arbitrary HTML, CSS,
Flutter widget trees, native views, or Unity objects.

## Repository contents

| Path | Purpose |
| --- | --- |
| [`src/index.mjs`](src/index.mjs) | Scene validator, familiar-call starter, and retry-safe event emitter |
| [`scene-manifest.schema.json`](scene-manifest.schema.json) | JSON Schema for editors, generators, and backend validation |
| [`examples/react/emit-scene.mjs`](examples/react/emit-scene.mjs) | JavaScript/React integration adapter |
| [`examples/flutter/emit_scene.dart`](examples/flutter/emit_scene.dart) | Equivalent Flutter event-delivery pattern |
| [`test/contract.test.mjs`](test/contract.test.mjs) | Fail-closed validation and idempotent retry tests |
| [`SECURITY.md`](SECURITY.md) | Trust boundaries and private vulnerability reporting |

This is a reference contract rather than a published SDK package. Copy or
adapt the small helper for your application, and use the maintained MediaSFU
SDK for room and media operations.

## Quick start

Node.js 18 or later is enough; the checks have no third-party dependencies.

```bash
git clone https://github.com/MediaSFU/mediasfu-custom-ui-recording.git
cd mediasfu-custom-ui-recording
npm test
npm run check
```

Create and validate the included familiar-call scene:

```js
import {
  createFamiliarCallScene,
  validateSceneManifest,
} from "./src/index.mjs";

const scene = validateSceneManifest(createFamiliarCallScene());

const customUiRecording = {
  enabled: true,
  scene,
};
```

Send `customUiRecording` through your authenticated application backend when
starting the normal MediaSFU recording lifecycle.

## Architecture and trust boundary

```text
Web, Flutter, native, or game client
  └─ bounded scene + ordered mutations
       └─ your authenticated backend
            └─ MediaSFU binds trusted room media
                 └─ standard H.264 video + AAC audio MP4
```

The client names logical sources; it never supplies a media producer ID,
filesystem path, output filename, storage credential, or compositor command.
Your backend must authenticate the caller, authorize recording control,
validate every scene and mutation, and resolve media only from the current
server-owned room state.

### MediaSFU Cloud and MediaSFU Open

- **MediaSFU Cloud** is the managed service. Confirm that custom-scene recording
  is enabled for your account before integrating it.
- **MediaSFU Open** is your own locally operated MediaSFU media server. You own
  its server configuration, recording processor, storage, monitoring, and
  feature enablement.

This repository contains the portable application contract; it does not expose
private MediaSFU infrastructure or install a recording processor.

## Start safely through your backend

Keep reusable MediaSFU API credentials out of browsers, mobile binaries,
desktop applications, game builds, logs, and screenshots. Obtain account and
API details from [MediaSFU](https://mediasfu.com/) and follow the
[developer documentation](https://mediasfu.com/docs/) for secure room creation
and joining.

A browser-facing route should contain only application-safe data:

```js
async function startCustomRecording(roomName, scene) {
  const response = await fetch(
    `/api/rooms/${encodeURIComponent(roomName)}/recordings`,
    {
      method: "POST",
      credentials: "include",
      headers: {"content-type": "application/json"},
      body: JSON.stringify({
        customUiRecording: {enabled: true, scene},
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Recording request failed (${response.status})`);
  }

  return response.json();
}
```

The route shown above belongs to your application; it is not a universal
MediaSFU endpoint. Your server translates the authorized request into the
recording operation supported by your MediaSFU account or deployment.

## Keep the recorded UI synchronized

Send small mutations instead of resending the full scene:

```js
import {createSceneEventEmitter} from "./src/index.mjs";

const emitter = createSceneEventEmitter({
  namespace: "support-call",
  send: async (event) => {
    const response = await fetch("/api/rooms/current/recording-scene", {
      method: "POST",
      credentials: "include",
      headers: {"content-type": "application/json"},
      body: JSON.stringify(event),
    });

    if (!response.ok) {
      throw new Error(`Scene event rejected (${response.status})`);
    }

    return response.json();
  },
});

await emitter.emit([
  {layerId: "mic-control", property: "fill", value: "#D9485F"},
  {layerId: "mic-label", property: "content", value: "MUTED"},
]);
```

If delivery is uncertain, call `retryPending()`. It resends the exact pending
sequence and idempotency key. Do not emit another change until the pending one
is accepted or definitively rejected.

## Scene contract at a glance

### Sources

Scene v1 accepts 1–16 logical video sources with one of these roles:

- `remote-camera`
- `local-camera`
- `screen`

The server—not the client—binds each logical source to trusted room media.

### Layers

| Layer | Important fields |
| --- | --- |
| `video` | source, frame, fit, mirroring, corner radius, tint |
| `shape` | rectangle/circle, fill, stroke, opacity, corner radius |
| `text` | plain text, color, size, weight, alignment, line limit |

Frames must fit inside the canvas. Unknown fields and executable content fail
closed.

### Live mutations

| Property | Valid target/value |
| --- | --- |
| `visible` | Any declared layer; boolean |
| `content` | Text layer; bounded plain text |
| `fill` | Shape layer; `#RRGGBB` or `#RRGGBBAA` |
| `opacity` | Shape layer; number from 0 to 1 |

Use [`scene-manifest.schema.json`](scene-manifest.schema.json) as the editor and
build-tool contract, and `validateSceneManifest()` as the executable JavaScript
guard.

## Recording lifecycle

1. Start ordinary MediaSFU recording with the initial scene.
2. Send ordered mutations through your authenticated backend.
3. Pause and resume with the normal recording controls.
4. Stop capture and show a **Finishing recording** state.
5. Wait for terminal completion before offering playback or download.

Paused wall time is excluded from the scene clock. A completed artifact follows
the standard filename convention:

```text
Recording_<roomName>_<outputStyle>.mp4
```

Verify non-empty H.264 video and audible AAC audio before exposing the result.
Raw parts may exist under your server's retention policy, but they are not the
application-facing recording.

## Platform guidance

- **React and web:** keep `MediaStreamTrack` objects in application state and
  send only the JSON scene through your backend.
- **Flutter:** load the same validated JSON from a bundled asset or shared
  model; the included Dart emitter preserves sequence and retry identity.
- **React Native, Expo, native Android/iOS, and Unity:** generate the same JSON
  contract in the host language. Do not infer first-class SDK helpers where a
  maintained SDK does not expose them.

Room creation, joining, producing, consuming, and normal recording controls
remain the responsibility of the relevant MediaSFU SDK or API.

## Security rules

A client scene must never contain:

- API keys, tokens, cookies, or authorization headers;
- filesystem, storage, or output paths;
- producer IDs or server-owned source claims;
- arbitrary URLs, HTML, CSS, or widget trees; or
- commands, shell fragments, FFmpeg filters, or executable expressions.

See [`SECURITY.md`](SECURITY.md) for reporting guidance.

## Release acceptance checklist

- Validate the scene and every mutation on both client and backend.
- Authorize every recording action through the signed-in backend.
- Resolve room media and participant consent on the server.
- Retry an uncertain update with the same sequence and idempotency key.
- Verify local-preview mirroring without mirroring remote video or screens.
- Exercise pause/resume, participant leave, host leave/end, and room cleanup.
- Keep the UI in a finishing state until terminal completion.
- Review a real two-participant MP4 with visible video and audible audio.
- Scan the client bundle, documentation, logs, and screenshots for credentials.

## Support and documentation

- [Custom recording scenes guide](https://mediasfu.com/docs/usage/custom-recording-scenes/)
- [MediaSFU documentation](https://mediasfu.com/docs/)
- [SDK usage guides](https://mediasfu.com/docs/sdks/)
- [MediaSFU website](https://mediasfu.com/)
- [MediaSFU GitHub organization](https://github.com/MediaSFU)

## License

This reference is available under the [MIT License](LICENSE).
