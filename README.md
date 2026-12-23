# MediaSFU Custom UI Recording: record your own screen design

Describe your call or classroom screen once, as a short JSON scene, and get a recording that looks like your app instead of a standard grid. The same scene works from web, Flutter, phone and game apps.

[Docs](https://mediasfu.com/docs/) · [Get a free key](https://mediasfu.com/api-keys) · [Ask to have it turned on](https://mediasfu.com/support)

**First, the simple way.** Most recordings need no code: choose the layout, name labels, background, text and watermark in the [recording options](https://mediasfu.com/docs/usage/custom-recording-scenes/). Use this repository when your own layout has to be in the video. Custom scenes are turned on per account, so ask support first.

## What you get

- **A checker for scenes,** written in TypeScript and ready to use from JavaScript, with nothing to install. Mistakes are refused with a clear message.
- **Types for everything:** your editor knows every layer, colour and change.
- **A JSON schema** for your editor and your backend.
- **A sender for changes during the call,** such as a muted microphone or a new title. It repeats a lost change without applying it twice.
- **Examples** for React, and for Flutter.

## Quick start

You need Node.js 18 or newer.

```bash
git clone https://github.com/MediaSFU/mediasfu-custom-ui-recording.git
cd mediasfu-custom-ui-recording
npm test
```

You should see all tests pass. Then make your first scene, in a file next to `package.json`:

```ts
import { createFamiliarCallScene, validateSceneManifest, type CustomUiRecording } from "./src/index.mjs";

const scene = validateSceneManifest(createFamiliarCallScene());
const customUiRecording: CustomUiRecording = { enabled: true, scene };
```

In plain JavaScript it is the same without `type CustomUiRecording` and `: CustomUiRecording`.

Send `customUiRecording` to your own backend, and let it start the recording.

## How it works

```text
Your app ── scene, then small changes ──▶ your backend ──▶ MediaSFU ──▶ MP4 with your layout
```

A scene has a canvas, up to 16 video sources (`remote-camera`, `local-camera`, `screen`) and layers:

| Layer | What you can set |
| --- | --- |
| `video` | Which source, position, fit, mirror, round corners, tint |
| `shape` | Rectangle or circle, fill, outline, opacity |
| `text` | Plain text, colour, size, weight, alignment |

During the call you can change four things: `visible`, `content` (text), `fill` and `opacity` (shapes).

```ts
import { createSceneEventEmitter } from "./src/index.mjs";

const scene = createSceneEventEmitter({ send: sendToYourBackend });
await scene.emit([{ layerId: "mic-label", property: "content", value: "MUTED" }]);
```

If you don't know whether a change arrived, call `scene.retryPending()`.

## What is in it

| File | For |
| --- | --- |
| [`src/index.mjs`](src/index.mjs) | Checker, sample scene, sender. Import this one; its types come along |
| [`src/index.mts`](src/index.mts) | The TypeScript source. After a change: `npm install`, then `npm run build` |
| [`scene-manifest.schema.json`](scene-manifest.schema.json) | The exact format |
| [`examples/react/emit-scene.ts`](examples/react/emit-scene.ts) | React |
| [`examples/flutter/emit_scene.dart`](examples/flutter/emit_scene.dart) | Flutter |

## Before you go live

- Start recordings from your backend, only for people who may do so, and tell everybody that they are recorded.
- Keep the API key on the server. A scene never contains keys, file paths, web addresses or HTML.
- Check every scene on the backend too.
- Watch one finished recording with two people: picture, sound, and that paused time is left out.

## More

- [Recording options](https://mediasfu.com/docs/usage/custom-recording-scenes/) · [Cloud recording](https://mediasfu.com/cloud-recording) · [Security](SECURITY.md)
- Questions: support@mediasfu.com or the [forum](https://mediasfu.com/forums)

[MIT licence](LICENSE)
