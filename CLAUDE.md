# intellij-svelte

Svelte 5 UI and TypeScript logic for IntelliJ Platform plugins, with no Kotlin to write
This file is for contributors and coding agents; it is never published

# What matters most

Ease of use, developer experience and scalability, as in `winui-svelte`: judge every public API as a first-time plugin author meets it

- Almost nothing required, sensible defaults, names a frontend engineer already knows (web-shaped APIs)
- Types strict enough that a wrong prop, option or extension-point attribute fails `tsrs`/`svelte-check`, with autocomplete doing the teaching
- Build and run-time errors name the file or key and the fix
- JSDoc with a 3-line example on every exported function
- Breadth comes from generation (the metadata model, generated typings), never from hand-written per-feature code that must be repeated

# Stack

- Bun only; Node 24+; TypeScript ESM with `erasableSyntaxOnly`; Svelte 5; zod for every loose boundary; Rust (cargo): one workspace at the root
- Type-check and emit with `tsrs` (`bun run check`, `bun run build`), never `tsc`
- `src/` is the library (protocol areas, entrypoint kinds, Node APIs), `native/crates/` the Rust crates that ship in or run inside a built plugin, `tooling/` what only builds and develops one (`tooling/crates/`, and `tooling/metadata/` the JVM dumper), `host/` the one generic Kotlin host, `examples/` the plugins that prove it
- In `native/crates/`: `style-engine` is the CSS engine (`src/css/` keeps the stylesheet compile step and the catalog's front), `runtime-addon` the Node addon a plugin ships, `devices-addon` the optional one only a plugin that imports `web-apis/devices` ships, and `media-sniff`, `video-frames`, `video-decoders` (OS decoders) and `video-preview` (the thumbnail call) the napi-free video pieces any addon binds. In `tooling/crates/`: `theme-engine` the themes, `toolchain` the build steps (i18n, manifest, extension shims), `toolchain-addon` its Node addon, `svelte-hot`, `host-hot` and `web-hot` (over `hot-core`) the dev servers, `intellij-dev` what runs `host-hot` and `web-hot` and replaces them, and `handover` how one dev process hands over to the next, and `hotswap-agent` the JVM Tool Interface agent (`-agentpath`) a sandbox IDE starts with, which swaps rebuilt classes in
- Building a plugin needs cargo: no addon is prebuilt in this repository. An addon or dev server is built only when it is missing, so after editing a crate run `cargo build --release` at the root
- The index and the reference of `API.md` are generated from the doc comments in `dist/`: after changing an export run `bun run build && bun run gen:api`. A new `package.json` subpath goes in `scripts/api-doc/sections.ts`; `src/api-coverage.test.ts` fails otherwise
- A feature is an **area** (one protocol file, one Node API, one Kotlin package, one line in each aggregator) or an entrypoint **kind** (one module in `src/pipeline/kinds/<group>/`): see `README.md` "Extending"
- Wire strings are a contract: the Kotlin `wire/MessageType.kt`, `wire/web/WebMessages.kt`, `ui/Tag.kt` and `ui/style/StyleKey.kt` are generated from `src/protocol/names` by `bun run gen:wire` (never edit them; `--check` and `src/protocol/kotlin-mirror.test.ts` fail on drift), and any shape change bumps `PROTOCOL_VERSION`

# Which rules win

1. Google's style guide for the language (TypeScript, JavaScript, HTML/CSS, JSON, Markdown, XML); for Kotlin, the Android Kotlin style guide and the Kotlin coding conventions
2. Avi's house rules, which add to it and win only where Google is silent: [winui-svelte's `CLAUDE.md`](https://github.com/avi12/winui-svelte/blob/main/CLAUDE.md) is the reference, and this repository follows its TypeScript sections word for word (named exports, early returns, `is`-prefixed positive booleans, 2+ parameters as one destructured object, no explicit return types, `as const` UPPER_CASE enums, no inline lint disables, no type assertions without a reason, `#src/` not `../`)
3. A conflict is settled by adding a row to the table in the winui-svelte file, not ad hoc

# Kotlin (`host/`, `tooling/metadata/`)

The same lint stack as `winui-svelte/ide/webstorm`: the rules of ktlint 1.8.0 and detekt 1.23.8 with the shared `lint-config` Kotlin presets, which `bun run lint` checks with the native `kotlin-lint` (no Java; the first run builds it with cargo) and `./gradlew ktLint` with ktlint itself; the repo's `.editorconfig` is identical to winui-svelte's

- 2-space indent and 120 columns, no wildcard imports, sorted imports, no trailing commas
- Full-word names; booleans `is`/`has`/`can`/`should`, positive; constants `SCREAMING_SNAKE_CASE`
- `val` over `var`, immutable collections, data classes for data, sealed types or enums for closed sets (never scattered string literals: wire names live in `wire/MessageType.kt` and `wire/Field.kt` only)
- Early returns; a compound or comparing condition goes into a named boolean; no `!!`; no nested `try`
- The narrowest visibility: `internal` by default, `public` only for what `plugin.xml` names (the classes the generator writes)
- No work at load: `by lazy` or an `object` with lazy members; no mutable top-level state
- No comment that restates the code; a comment only for a platform quirk, a required order or a dead end (and for the detekt dodge in `actions/`)
- SOC: pure logic (JSON, wire, diffing, planning, parsing) in plain files with no `com.intellij` imports and unit tests; platform glue thin, one concern per file, one package per area, about 150 lines at most
- DRY / single source of truth: before writing a helper, constant or type, find the one that exists and extend it; a value shown or acted on in two places resolves through one source
- Threading as in `docs/intellij-surface.md`: never block the UI thread or typing on Node; reads in read actions off the UI thread; writes through one undoable command; no `@ApiStatus.Internal` API (`verifyPlugin` gates it), except in `dev/internal`, which only a development run compiles
- No `@Suppress`; a rule that is wrong is fixed in `lint-config`, never worked around

# Capabilities, several projects (`docs/capabilities-and-projects.md`)

- A capability is what a project may not have right now, in any IDE (the index, the browser, the terminal), and one window can hold several projects: ask "does this project have it now?" (`ProjectCapabilities`) and "which project is this?" (`projectOfCall`), never which product it is; `src/pipeline/host/host-questions.test.ts` fails where other code asks the platform
- A new capability is two rows: a name in `src/protocol/names/capability.ts` and a source in the table of `host/.../capabilities/CapabilitySource.kt`; never a new message, error class, option or API function
- One failure format: what lacks a capability throws `CapabilityUnavailableException` (an exception of the platform that means it is a row in `capabilities/Failures.kt`), the failed answer carries `missing`, and the link raises `CapabilityUnavailableError`. "Found nothing" and "could not look" always differ
- What the host keeps of the app's answers is kept under a `Stamp`, which counts how often the project got something it
  lacked: an answer given without it may be one that could not look, so it is asked again
- Every class the build registers is a `HostExtension` (`extensions/`), the one place that names a mark an IDE asks for (`DumbAware`), or is listed with its reason in `src/pipeline/host/host-extension.test.ts`; nothing waits for a capability without a limit
- A project is chosen only by `projectOfCall` (`projects/`), which gives null rather than guess between several; code that belongs to a `HostService` uses its project
- Extension instances and `object`s are shared by all projects and threads, so they hold no state: it lives in a project service, as an immutable value swapped atomically or in a map with atomic compound operations. What a method with no arguments answers for goes through `ThreadAnswers`; `src/pipeline/host/host-state.test.ts` lists what may change, with its reason
- A handler that may wait long is one of `concurrentHandlers`, outside the IDE queue, and ends when the app gives the call up (`cancelRequest`)

# Linting

After each change run `bun run lint` and `bun run test`; after anything that removes or rewires code run `bunx fallow dead-code --root .`

- Never silence a rule to pass: exemptions are file-scoped entries in the config (`.oxlintrc.json`, `.templatelintrc.json`, `.fallowrc.json`) with their reason, never at the line
- `bun run lint:fix` runs fixers only; JS/TS fixers on your own files are `bunx oxlint --fix <paths>` and `bunx oxfmt <paths>`
- Gates before a change is done: `bun run check`, `bun run lint`, `bun run build && bun run test`, `bun run check:svelte-matrix`, `fallow dead-code`, `bun run gen:manifest --check`, `bun run gen:wire --check`, `bun run gen:contract --check`, from `host/` `./gradlew.bat compileKotlin test ktLint verifyPlugin --offline "-PideHome=<IDE>"`, from `tooling/metadata/` `./gradlew.bat test`, and `bun run verify:examples` (every `examples/*` builds a zip the verifier accepts; `--changed` while iterating)

# Dev reload (`src/cli/dev/`, `src/dev/`, `tooling/crates/intellij-dev/`, `tooling/crates/host-hot/`)

- Every plugin edit must apply live in a sandbox `dev` run: no plugin reload, no IDE restart. A new feature decides how its edits apply live and tests that path; a reload outcome is a gap, not a fallback
- `dev` applies host changes live: `host-hot` (`src/session/`) regenerates the host project in a child `prepare --dev`, compares its files with what the IDE runs, and `src/host/plan.rs` (pure, tested) says nothing / live / apply / swap / pending / restart
- Apply: `prepare --dev` splits the descriptor (`tooling/crates/toolchain/src/descriptor/split.rs`): the jar keeps identity, themes, non-dynamic points, the plugin's own extension points (the host withdraws one that changes or goes) and the dev opener; `intellij-svelte-dev.json` lists the rest, which `host/.../dev/contributions/DevContributions.kt` registers with a disposable each and diffs on every `apply.json` request `tooling/crates/host-hot/src/host/live_apply.rs` writes into the exchange folder; an extension that names a resource file carries a stamp of it (`descriptor/resources.rs`), so an edit of the file registers it again, reading from disk; settings and icons are read from disk (`DevResources`), and a value parsed from settings uses `HostSettings.derived`, never `by lazy`
- Swap: the hot-swap agent redefines loaded classes (never with enhanced class redefinition, which has crashed the IDE; a reshaped class comes under a new class name and the contributions that name it register again, so a class with fields applies live. A development jar is rewritten so each class's private fields live in one holder (`jvm/classes/fields.rs`, runtime in `host/src/hot`), so an added, removed or retyped field swaps into living objects, a statement a constructor gains runs on them once (groups), and a method the platform calls that a class gains is reached through a patched platform method (`HotOverrides`); `--no-hot-fields` turns that off, and what still waits is in `tooling/PROTOCOL.md`) and defines new or changed unloaded ones straight into the plugin's class loader; `gradle.properties` (`bundledPlugins`, the compile's classpath), `build.gradle.kts` and the scripts it applies (`host/gradle/*.gradle.kts`, one per concern; they hold no code that names a type of a plugin in its `plugins` block, which an applied script cannot see) count as code: the classes the rebuild makes are swapped in. Every resource applies live: `dev/internal` puts a jar packed from the resources folder ahead of the plugin's own, and the jar leaves out the folders the IDE lists (`host/build.gradle.kts`). `dev` never reloads the plugin: what cannot apply or swap (the host's other build scripts, such as `settings.gradle.kts`, a silent host, no agent) keeps the old code, and the console and an IDE notification say what is pending and the step (`host/failure.rs`).
- A constructor property added with a default (`shrink: Double = 1.0`, `Inner()`, `text.length` of a kept `text`) gets that default on living objects, which old code made without it (`fields/initial/defaults.rs`). A field whose first value cannot be replayed (a value read from a parameter no field kept and with no constant default) does not hold its class: living objects start with null or zero and `dev` prints a note naming the class and field, unless the field's type does not allow null (a Kotlin non-null field), when the class comes under a new name instead, so no read ever finds null. Only an enum that loses a constant or changes a constructor waits, as does a class the platform serializes by field name; both say why (`tooling/PROTOCOL.md`, "What applies live"). `bun run verify:hotswap` replays a corpus of edits through the planner and must stay green
- A constructor a class gains, or whose signature it changes, applies live: its construction sites call a generated
  factory (`jvm/classes/fields/methods/ctor.rs`), the object is made through the superclass's constructor alone
  (`HotConstructors`) and the rest of the constructor runs on it; objects that live keep their class. A class the platform
  makes itself still takes the renamed version. A running class an older rewrite made keeps the fields it still holds, so a
  dev run against an IDE that runs an older host build swaps what it can and holds only the classes whose structure differs
- What contributions need at run time: the jar depends optionally on the plugins that declare a point one of its contributions extends, on the VCS, JCEF and test-runner modules, and on those its own Java or Kotlin code needs, not on every plugin that declares a point (`withOptionalDependencies`, `tooling/crates/toolchain/src/descriptor/jar.rs`); a theme or scheme reads its file through the disk overlay on the plugin's class path; languages read `appPath()`, the host project's `app` in dev; the host's own startup activities implement `StartsWithProject`, so one added live runs now (never call the override-only `ProjectActivity.execute`); applies run in a write action on a non-modal EDT, and `dev` waits on the host's `received.json` while a dialog holds them
- The host must stay unloadable: no `ApplicationComponent`, no static listeners, nothing registered without a `Disposable` parent, a project service stops its Node process in `dispose`; `DevReloadWatcher` nudges the IDE's VFS because it looks for a rebuilt plugin only on window focus
- Work in flight survives a swap: a project module imports another through one live namespace per module (`engine/evaluate/live-namespace.ts`), so a fetch, stream or child process the old code started answers into the new version's handlers (`engine/in-flight.test.ts`)
- A replaced module's timers are handed over (`src/dev/native/loading/timers.ts`): a timer the new version starts of the same kind and delay takes the old one over, keeping its schedule, so a pending one fires once, into the new callback; one nothing took over goes on, owned by the new version (a timeout fires once, an interval keeps ticking), and what it calls by a top-level name runs the new code through the module's forwarders (`engine/evaluate/forward.ts`), so no work in flight is dropped; a
  development run compiles lambdas to classes (`host/build.gradle.kts`), so an added lambda swaps. An added or removed
  method or field and a changed supertype apply under a new class name when a contribution names the class
- Windows maps the plugin's jars, so `host-hot` (`src/jvm/attach/install.rs`) renames them aside before Gradle writes new ones; `host/gradle/dev-run.gradle.kts` drops `idea.required.plugins.id` because the IDE never unloads a required plugin
- An edit of `svelte-hot`'s crates applies live: it runs from a copy in `target/dev-run`, `src/dev/native/processes/server-process.ts`
  (through `processes/supervise.ts`, as the app's Node process holds its pipes) builds and replaces it, and the new one
  takes over the running modules (`--adopt`)
- `host-hot` and `web-hot` run under `intellij-dev`, which builds and replaces them, and itself (`handover` renames the
  running program aside and builds anew); `src/dev/native/processes/launch.ts` only spawns it, for `dev`
  (`src/cli/dev/native-loop.ts`) and the pages server (`src/dev/pages/serve.ts`)
- `intellij-dev` never ends because a program of the run failed, only when its input ends or the server ends with code 0 (its IDE closed, or another run took over): a server that ends with another code, a successor that dies and a latest program that was killed are said on the console and in the problem feed (`dev-server`, "Dev server ended on its own"), and the server starts again with a wait that doubles from 1 s to 30 s (an edit ends the wait), by the program that still runs (`src/session/revive.rs`)
- The runtime's own code applies live too: the module graph's behavior, the swap and the hot context are one
  module, `src/dev/native/engine/engine.ts`, which `host.ts` imports again (`loading/reload-modules.ts`) when a file of its folder
  changes, on the state `graph-state.ts` keeps. A change of that state's shape (`GRAPH_STATE_SHAPE`) is refused with
  the reason and waits for the next run, as does the wiring that holds the process's pipes, hooks and timers
  (`host.ts`, `runtime.ts`, `server-process.ts`, `supervise.ts`, `loading/module-graph.ts`'s facade, `timers.ts`)
- A protocol bump never asks for a restart: a framework whose `PROTOCOL_VERSION` differs from the host the IDE runs (`runningProtocol` in the status) leaves the old app running until `host-hot` swaps the new host in (`src/dev/server/host-protocol.ts`), `host-hot` holds the app's updates meanwhile and while the host does not compile (`session/hold.rs`), and what keeps it out is the pending line
- Every problem `dev` surfaces also goes to the problem feed (`tooling/crates/problem-feed`, `<plugin>/.intellij-svelte/dev/problems.jsonl` and `~/.intellij-svelte/dev-problems.jsonl`); a new failure path raises there too, and agents read it with `intellij-svelte problems [--follow]` (`docs/guide/workflow.md`, "For coding agents")
- A change of the framework's `dist` (a rebuild) is served once it has been quiet for 500 ms, and a failed import keeps the previous plugin (`svelte-hot --framework`); `bun run build` writes `dist` beside itself and swaps it in

- An open completion list updates in place on every kind of hot update: a swap (`SwapRedraw`), an applied contribution (`DevContributions`) and a `refreshProviders` all call `refreshOpenLookups()` (`host/.../dev/lookup/OpenLookups.kt`), which invokes completion again into the lookup that is open (the platform reuses it), keeps its prefix and focus, and picks the row of the same lookup string once it is back (`LookupSelection`, pure and tested); a refresh of the hover kind no longer calls `hideAllHints` while a list is open

# Resource policy (memory)

- One Gradle daemon per Java, and one Java per IDE: Gradle runs on the IDE's own `jbr` whatever `JAVA_HOME` is (`gradle_java_home`), because a daemon serves one Java. Kotlin compiles in the Gradle daemon (`kotlin.compiler.execution.strategy=in-process`), so there is no second JVM; `host/gradle.properties` caps it (`-Xmx3g`, G1 returning idle heap every 30 s, `org.gradle.daemon.idletimeout` 20 minutes). Never add a `kotlin.daemon.jvmargs` or a second JDK to a build
- A dev process that is replaced is awaited and exits; `prepare --dev` is a short child (about 470 MB at peak), never a resident one
- The runtime's graph holds the code of the current versions alone: a swap retires what it replaced (`drop().retire`). Node never unloads a module imported by a versioned URL (measured: 300 edited versions all stay alive, about 0.45 MB each for a small module), so a long session grows with edits; only a new `dev` run reclaims it. The function format is the default (`moduleFormat: "esm"` in the plugin config, or `INTELLIJ_SVELTE_MODULE_FORMAT=esm`, which wins over the config, brings the URL loader back): the runtime calls each module as an async function (`engine/evaluate/`) from `svelte-hot --module-format function`, which frees a replaced version. `src/dev/native/real-server.test.ts` runs the real `svelte-hot` and runtime over a temporary project in both formats: 50 edits of a 20,000-object module leave 1 version alive and the heap +0.6 MB under function, 51 alive and +49 MB under esm. A test that feeds the runtime ES modules by hand imports `es-module-format.ts` first.
- Measure with `~/.claude/scratch-library/dev-mem-sample` (working set, private bytes, handles per process, by command line)

# i18n (`src/i18n/`)

- `chrome.i18n` shape on purpose: `_locales/<locale>/messages.json`, `getMessage`, `__MSG_name__`; the same module shape as `vscode-svelte`
- `catalog/` and `language/` have no Node imports; the build-time half is Rust (`tooling/crates/toolchain/src/i18n/`), called through `src/toolchain/i18n.ts`
- The UI language arrives in `environmentChanged.locale` (Kotlin `EnvironmentReporter`, `DynamicBundle.getLocale()`)
