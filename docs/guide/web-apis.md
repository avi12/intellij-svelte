# Web APIs and IDE APIs

The web's APIs the plugin runs on, the IDE's own, and drawing

## Web APIs

What a browser has, backed by the IDE, as globals or from `intellij-svelte/web-apis`

| API                                                | In the IDE                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| `new Notification(title, { body, actions, type })` | A balloon; `onclick` hears an action, `onclose` its end                      |
| `localStorage`, `sessionStorage`, `projectStorage` | The IDE's property store, per IDE, per run, per project                      |
| `storage.local` / `sync` / `session` / `project`   | `chrome.storage`: JSON values with `onChanged`; `sync` follows Settings Sync |
| `navigator.credentials`, `PasswordCredential`      | The IDE's password store; `credentials.delete(id)` forgets one               |
| `alarms`                                           | `chrome.alarms`; kept with the project, silent while it is closed            |
| `navigator.clipboard.readText()` / `writeText()`   | The clipboard                                                                |
| `matchMedia("(prefers-color-scheme: dark)")`       | The IDE theme, with `change` events                                          |
| `alert`, `confirm`, `prompt`                       | Modal dialogs; each returns a promise                                        |
| `commands`, `action`, `contextMenus`               | As in `chrome.*`, over the IDE's actions and menus                           |
| `bookmarks`                                        | `chrome.bookmarks`: folders are bookmark groups, URLs are `file:`            |
| `history`, `sessions`, `topSites`                  | Recent files, closed editor files, recent projects                           |
| `sidePanel`                                        | `chrome.sidePanel` over tool windows, by `id`; `close` too                   |
| `omnibox`                                          | Suggestions in your `<name>.search.ts` tab of Search Everywhere              |
| `search.query`                                     | Search Everywhere or Find in Files, with the text filled in                  |
| `identity`                                         | `launchWebAuthFlow` over the browser and a loopback redirect                 |

Bookmarks differ from Chrome where the IDE does: groups don't nest or move, a URL takes a line as `#L12`, a new URL or folder
gives a bookmark a new `id`, and `mnemonic` and `isDefault` are IntelliJ's own. The IDE keeps no dates or visit counts

Where these differ from Chrome: the redirect URL is `http://127.0.0.1:52871/<path>` (register it with the provider) and
`launchWebAuthFlow` is always `interactive: true`; `omnibox` has no address-bar keyword, and `onInputEntered` gets only
the text

Data, network and system APIs, as globals or from `intellij-svelte/web-apis`:

| API                                                | Behind it                                                    |
| -------------------------------------------------- | ------------------------------------------------------------ |
| `indexedDB`                                        | SQLite files in the plugin's folder of the IDE's system data |
| `caches`                                           | The same folder                                              |
| `navigator.storage` (`storageManager`)             | `estimate`, and `getDirectory` for a private folder          |
| `FileReader`                                       | Node's `Blob`                                                |
| `Worker`                                           | `worker_threads`; the script is a `file:` URL of a module    |
| `fetch`, `EventSource`                             | Node's, through the HTTP proxy of the IDE's settings         |
| `navigator.onLine`, `online` and `offline` events  | The machine's network interfaces                             |
| `navigator.getBattery()`, `navigator.deviceMemory` | The system's battery and memory                              |
| `navigator.wakeLock`                               | The system's own tool, for as long as the lock is held       |
| `navigator.setAppBadge()`, `clearAppBadge()`       | Text on the IDE's icon, where the system draws it            |
| `getScreenDetails()`                               | The screens as the IDE sees them, read when asked            |

A replaced module or a stopped plugin closes its databases (rolling back open transactions), workers, streams and
locks. `indexedDB` values are cloned with `v8.serialize` (no `Blob`) and its transactions run one at a time; proxy
scripts, SOCKS proxies and a Node without `http.setGlobalProxyFromEnv` connect directly

Media uses the standard names, from `intellij-svelte/web-apis` or the globals:

| API                                           | Behind it                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| `navigator.mediaDevices`                      | Microphones, speakers, `devicechange`, screen and IDE window sharing                    |
| `intellij-svelte/web-apis/gpu`                | WebGPU: compute, rendering and `Canvas.getContext("webgpu")`                            |
| `offscreen`, `runtime.sendMessage`            | A hidden page of `public/` with canvas, camera, WebCodecs, Web Audio                    |
| `documentPictureInPicture`                    | An always-on-top window showing a page of `public/`                                     |
| `printing`                                    | `getPrinters`, `submitJob` (after the user agrees)                                      |
| `MediaStreamTrackProcessor`, `MediaRecorder`  | Microphone audio as PCM chunks or WAV; a camera as `VideoFrame`s or a Motion JPEG AVI   |
| `ImageCapture`                                | A PNG of the shared screen, window or camera, when asked; `grabFrame()` of a camera     |
| `speechSynthesis`, `SpeechSynthesisUtterance` | The system's voices (SAPI, `say`, Speech Dispatcher)                                    |
| `bluetooth` (`web-apis/devices`)              | Bluetooth LE: `requestDevice`, GATT services, read, write, notifications (Windows only) |

A plugin opens a camera with `enableCameras()` of `intellij-svelte/web-apis/devices` and `getUserMedia({ video })`, after the
user agrees (Windows only so far; elsewhere `<WebView allow="camera">` lets its page call `getUserMedia`). `MediaRecorder`
writes a camera as a Motion JPEG AVI without sound, delivered at `stop()`; a screen share cannot be recorded.
There is no system audio, other programs' windows or speech recognition. `intellij-svelte/audio` plays
PCM through the host's speakers (`AudioPlayer`, with `setSinkId`, and `AudioOutput`); see [API.md](../../API.md#audio)

## IDE APIs

What an IDE has and a browser does not, from `intellij-svelte/ide`; each area is detailed in [API.md](../../API.md)

| Area                   | Calls                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Editor and project     | `openFile`, `readEditor`, `replaceSelection`, `readProjectInfo`, `isProjectActive`                                      |
| Documents              | `readDocument`, `applyEdits`, `scrollTo`, `onDocumentChanged`, `onEditorClosed`                                         |
| Decorations and embeds | `addHighlighters`, `mountEmbed`                                                                                         |
| Settings               | `defineSettings` (from `intellij-svelte/settings`)                                                                      |
| Progress, status bar   | `withProgress({ title }, async progress => { progress.report({ value }) })`, `setStatusBarMessage`, `showHint`          |
| Quick pick             | `pickValues({ items: [{ value, label, description?, detail? }], canPickMany? })`, `pickValue(...)`                      |
| Providers, lifecycle   | `refreshProviders(kind?)`, `addEventListener("pagehide", listener)` (from `intellij-svelte/web-apis`)                   |
| Workspace              | `readThemeColors`, `resolveReferences`, `sendKeys`                                                                      |
| What a project has now | `hasCapability("index")`, `onCapabilityChanged`: see [What a project may lack](../capabilities-and-projects.md)         |
| Icons and images       | `readIcon({ name, size })`, `readImage({ source, width, height })`: a PNG or SVG of any icon, for inlays and completion |
| Static files           | `runtime.getURL("page/index.html")`: the `file:` URL of a file of `<project>/public/`                                   |

A service the plugin starts once and shares goes in `runForPluginLifetime(async ({ signal }) => ...)`: an edit of the
entrypoint that happened to start it leaves it running, and `signal` aborts when the plugin stops. Check it after each
`await` of the start: `dev` runs the plugin again in the same process, and a service that comes up after the stop would
run beside the next one, with nothing left to end it.

```ts
let running: Promise<Service | undefined> | undefined;
export const ready = () =>
  (running ??= runForPluginLifetime(async ({ signal }) => {
    signal.addEventListener("abort", () => (running = undefined));
    const service = await connect({ signal });
    if (signal.aborted) {
      service.close();
      return undefined;
    }

    signal.addEventListener("abort", () => service.close());
    return service;
  }));
```

Everything a call makes in the IDE (highlighters, embeds, listeners) is removed when the plugin stops, so a re-run under
`dev` starts clean

### Projects, commits, builds and licenses

- `<name>.project-template.svelte` and `<name>.file-template.svelte`: the component is the step, with `values` to bind
  to; `generate({ values, directory })` returns `{ "relative/path": "text" }`. The project step runs before the project
  exists, so its app is the IDE's default project's: `background` does not run there, and project APIs have no project
- `<name>.checkin.ts`: `beforeCheckin({ message, files })` returns why a commit should wait, or nothing
- `<name>.build-tool.ts`: a change of one of `settingsFiles` offers "Load changes", which runs `reload`
- Paid plugins: set `declarative.productDescriptor`, then check the license

```ts
import { license, LicenseState } from "intellij-svelte/ide";

const { state } = await license.check();
if (state === LicenseState.UNLICENSED) {
  await license.requestRegistration("Sync needs a license");
}
```

Each applies live under `dev`

### A version control

A folder that holds `rootMarker` is a repository. What `changes` returns shows in the Commit tool window, and
`contentBefore` is the base of its diffs and of the gutter markers (`examples/vcs-mini` is a whole one)

```ts
// entrypoints/snapshots.vcs.ts
export default defineSourceControl({
  name: "Snapshots",
  rootMarker: ".snapshots",
  changes: root => compare(root), // [{ path, status: "added" | "modified" | "deleted" | "moved", previousPath? }]
  contentBefore: (path, root) => readSnapshot({ path, root }), // null for a file it does not track
  commit: (changes, message) => save({ changes, message })
});
```

`update(root)` adds Update Project and `history(path, root)` adds Show History. What a function throws is shown as the
IDE's version control error. `refreshProviders("vcs")` has the IDE ask again after the repository changed outside it

## Web view pages

A plugin whose `<WebView>` shows pages of its own can serve them with hot swapping while it develops. `servePages` from
`intellij-svelte/pages` runs `web-hot` (Rust, prebuilt in a release, else built with cargo; `INTELLIJ_SVELTE_WEB_HOT` names one built
elsewhere), which never reloads an open page; what it serves and supports is in
[PROTOCOL.md](../../tooling/PROTOCOL.md#web-hot-browser-pages)

```ts
import { servePages } from "intellij-svelte/pages";

const server = await servePages({ root: ".", pages: "webview", port: 5199 });
```

## Drawing on a canvas

`Canvas` is the web's 2D canvas painted by the IDE's Java2D: no browser, so it works in Android Studio too.
`examples/canvas-mini` draws, animates and takes the pointer

```svelte
<Canvas label="Load" width={200} height={40} draw={({ context }) => context.fillRect(0, 0, load * 200, 40)} />
```

- `draw` repaints when the state it reads changes and after an edit under `dev`; `isAnimating` runs it every frame
- With `bind:this`, `getContext("2d")` gives the context; `requestAnimationFrame` comes from the same import
- The calls of one tick leave as one batch. Sizes are CSS pixels; the picture is as sharp as the screen
- `measureText` and `getImageData` return promises: the IDE has the fonts and the pixels. `isPointInPath`,
  `isPointInStroke` and `getTransform` answer at once, as on the web
- Paths: `Path2D` (SVG path data too), `arcTo`, `roundRect` with a radius per corner. Paints: linear, radial and conic
  gradients, `createPattern`. Effects: shadows and the CSS `filter` functions (`url()` aside), blurred off the UI thread
- `drawImage` takes an `ImageBitmap`, another `Canvas` or a context's `canvas`
- Not there: `drawFocusIfNeeded`, `OffscreenCanvas`, composite operations beyond the Porter-Duff ones, and `url()`
  filters. A radial gradient is drawn around its second circle
- `getContext` answers `null` for any other kind; WebGPU is meant to plug into the same element

## 3D with WebGPU

`intellij-svelte/web-apis/gpu` is the web's `navigator.gpu` over your GPU, with the standard types, and every
`Canvas` then answers `getContext("webgpu")`. No browser is involved. `examples/gpu-mini` draws a turning triangle:

```ts
import { requestAnimationFrame } from "intellij-svelte/components";
import { gpu } from "intellij-svelte/web-apis/gpu";

const device = await (await gpu.requestAdapter())?.requestDevice();
const context = canvas.getContext("webgpu"); // canvas is the <Canvas>'s `bind:this`
context?.configure({ device, format: gpu.getPreferredCanvasFormat() });
```

- Only a plugin that imports it ships the addon (about 2 MB in the zip for each platform)
- Devices, canvases and frame loops end with the plugin and with the code an edit replaces under `dev`
- Frames reach the IDE through a temporary file, not the wire. The next one is written once the IDE has the last
- The picture is `canvas.width` by `canvas.height` pixels; it is not scaled up for a dense screen by itself
- For three.js call `installWebGpuGlobals()` first, then give `WebGPURenderer` the `context.canvas`
- Render bundles (`createRenderBundleEncoder`, `executeBundles`) and query sets (`createQuerySet`, occlusion, and
  timestamps on a device that asked for `timestamp-query`, in nanoseconds, with `resolveQuerySet`) work as on the web
- `queue.copyExternalImageToTexture` takes an `ImageBitmap` (PNG, JPEG, GIF) or an `ImageData`, with `flipY`,
  `premultipliedAlpha` and the formats the web lists; the `display-p3` color space throws `NotSupportedError`
- Not there: `importExternalTexture`. The web takes only a video element or a `VideoFrame`, and a plugin has neither;
  wgpu's external textures also exist only on its DirectX 12 and Metal backends, and its Vulkan backend (the default
  here on Windows and Linux) has none
