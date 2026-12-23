# Split mode

`splitMode: true` in `intellij-svelte.config.ts` builds the plugin for remote development in split mode. Off by default:
a plugin without it is unchanged, and still works in remote development with its UI streamed from the host.

Status: it builds and `verifyPlugin` says Compatible (WebStorm 263.8311). It has **not been run** in a split IDE.

## How it works

The host stays one module with one class loader. Three small content modules (`host/src/split`) carry the existing
wire, lines of text, between the two machines:

| Module               | Holds                                                             |
| -------------------- | ----------------------------------------------------------------- |
| `<plugin id>.shared` | one `@Rpc` interface: a `Flow` of lines out and `send(line)` back |
| `.backend`           | its implementation, on the side with the project and the app      |
| `.frontend`          | the client, on the side with the screen                           |

- The modules and the host meet at extension points of the plugin typed with JDK interfaces, so no module needs
  another class loader's classes
- A process that loads only the frontend module is the frontend; only the backend module, the backend; both, a local IDE
- The app runs on the backend. Messages for the screen (UI commits, dialogs, notifications, canvas, clipboard, audio,
  icons) go to the frontend (`split/SplitRouting.kt`); the rest, the bridge included, is answered on the backend
- What the project has or lacks (`hasCapability`, `onCapabilityChanged`) comes from the backend alone, except the browser:
  a web view draws on the screen, so the frontend answers for it. `offscreen` and `documentPictureInPicture` open on the
  backend and reject when that side has no browser
- `src/split` is a Gradle build of its own on Kotlin 2.4.0, the version the `rpc` compiler plugin works with, and Java 25.
  Its first build needs the network

## Hot swap

- App and component edits: the one app process on the backend takes them as always, and its commits reach the frontend
- Host classes: the frontend's agent starts with `follow:<exchange>` and swaps the same jar into its own process
- `dev --sandbox` starts both processes through `runIdeSplitMode`
- The three side modules change only with a new intellij-svelte version, which waits for the next run

## Limits

- Tool windows and status bar widgets are hidden on the backend. Settings pages, custom editors and actions are
  registered on both sides and have not been tried
- Web views that read the plugin's `public/` files by path have not been tried across machines
- A frontend finds its project on the backend by name, and the newest frontend replaces the one before it
- `fleet.rpc` and `com.intellij.platform.rpc` are experimental API

## To verify in a running split IDE

1. A tool window renders and its events reach the app
2. A TypeScript edit and a host edit apply in both processes, and `dev` stops both
