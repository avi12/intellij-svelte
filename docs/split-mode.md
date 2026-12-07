# Split mode

Status: not built. There is no `splitMode` option. Researched against WebStorm 263.7307 and the SDK docs.

## What works without it

A plugin that is not split loads on the backend in remote development: Node runs on the remote host, and the IDE draws
the plugin's UI there and streams it to the client, with the connection's latency
([docs](https://plugins.jetbrains.com/docs/intellij/split-mode-and-remote-development.html)). How the host's custom
painting and web views fare there has not been tried.

## What a split build needs

- Three Gradle projects and content modules: `plugin.xml` lists `<content>`, each module has `<id>.<side>.xml` at its
  jar root and its own class loader. `<extensions>`, `<actions>`, listeners and `<depends>` move out of `plugin.xml`
- A module lands on a side by depending on `intellij.platform.frontend` or `intellij.platform.backend`; the backend
  also needs `intellij.platform.kernel.backend` and `intellij.platform.rpc.backend`
- The `rpc` and `org.jetbrains.kotlin.plugin.serialization` compiler plugins in all three modules, and
  `kotlinx-serialization` as compile-only
- An `@Rpc` interface in the shared module, implemented on the backend and registered through
  `com.intellij.platform.rpc.backend.remoteApiProvider` (a dynamic extension point)
- A run and verification of two processes (`runIdeBackend`, `runIdeFrontend`)

## Design

Keep Node and the project model on the backend and tunnel the existing wire, which is already lines of text
(`wire/LineTransport.kt`), so no message type needs a DTO of its own:

| Module   | Holds                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------- |
| shared   | `wire`, `json`, one RPC interface: a `Flow` of lines to the frontend and `send(line)` back         |
| frontend | surfaces, widgets, canvas, paint, layout, dialogs, status bar, tool window and settings UI, themes |
| backend  | the Node process, documents, workspace, indexes, language features, run, debug, VCS, secrets       |

The backend routes each message to a side by its `MessageType`, from one table in the shared module. The table above
sorts host packages by what they do; no package has been compiled against one side yet.

## Blockers

Build:

- Neither compiler plugin is in the Gradle cache, so nothing with `@Rpc` builds with `--offline`
- The newest published `rpc` compiler plugin for Kotlin 2.4 is
  [`2.4.0-RC-0.1`](https://packages.jetbrains.team/maven/p/ij/intellij-dependencies/com/jetbrains/fleet/rpc-compiler-plugin/maven-metadata.xml),
  and the host compiles with Kotlin 2.4.21. A compiler plugin is tied to its Kotlin version

Hot swap, which every change must keep:

- `HotSwapAgent.swap` updates the classes of one class loader (the newest) and defines new ones into it. A split
  plugin has a loader per module
- `dev/DevPlugin.kt`, `dev/internal/InternalWithdrawals.kt` and `DevContributions` assume one loader and one plugin
  descriptor
- `dev` runs one IDE with one agent and one exchange folder; split mode runs two JVMs that must both apply an edit
- Whether the IDE registers a content module's contributions live can only be learned in a running split IDE

Design:

- The bridge (`host/.../bridge`) hands Node references to objects in one JVM. With no author code to say which side a
  call belongs to, a call on a UI object and one on a project object cannot both be routed correctly
- Surfaces on the frontend with Node on the backend put a network round trip behind each UI event

## Stability

- The modular plugin format is
  [experimental](https://plugins.jetbrains.com/docs/intellij/modular-plugins.html) and recommended only for remote
  development
- `fleet.rpc.RemoteApiDescriptor` and the `com.intellij.platform.rpc.topics` package are `@ApiStatus.Experimental`,
  and the `fleet.rpc` module is declared `visibility="internal"`
- Verifier runs have reported internal API in code the `rpc` plugin generates; JetBrains calls that
  [a bug in the API statuses](https://platform.jetbrains.com/t/package-com-intellij-platform-rpc-is-marked-internal-in-2025-3/3818)

## When to take it up again

1. An `rpc` compiler plugin exists for the host's Kotlin version, and both compiler plugins are cached
2. A spike with one `@Rpc` module passes `verifyPlugin` with no internal API
3. The agent and the dev contributions handle several class loaders, tested, before any split descriptor is generated
