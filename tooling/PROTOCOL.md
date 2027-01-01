# svelte-hot: the contract between its parts

`intellij-svelte dev` runs on a Rust server; Vite only builds. The
server owns watching, resolution, TypeScript stripping, `import.meta.glob` and `import.meta.env`, and the module
graph. JavaScript owns the Svelte compiler, the other file kinds, and running the modules.

## Module format

`svelte-hot --module-format function` (the server's own default is `esm`; the runtime's default is `function`, so a dev run passes it unless the config's `moduleFormat` or `INTELLIJ_SVELTE_MODULE_FORMAT` says `esm`) serves each module as the body of an async function in Vite's module-runner shape: `__vite_ssr_import__(specifier, meta)`, `__vite_ssr_dynamic_import__`, `__vite_ssr_exportName__`, `__vite_ssr_exportAll__`, `__vite_ssr_import_meta__`, `__vite_ssr_exports__`, and `__vite_ssr_ready__` between the imports and the module's own code, so modules side by side wait for a top-level `await` together; no line moves. The runtime reads the project specifiers from the string literals of the two import helpers (`importsOfFunctionModule`), since the served code has no `import` statements. `?raw` and `?url` answers are converted too. Fixtures: `tooling/crates/hot-core/tests/fixtures/function-format/`.

## Parts

| Part    | Source                       | Runs as                                           |
| ------- | ---------------------------- | ------------------------------------------------- |
| Runtime | `src/dev/native/`            | the Node process the IDE starts (`host.ts`)       |
| Server  | `tooling/crates/svelte-hot/` | the Rust binary `svelte-hot`, the runtime's child |
| Core    | `tooling/crates/hot-core/`   | a library inside the server                       |

The compiler runs inside the runtime, so a run is two processes. The IDE's protocol is on the runtime's stdin and
stdout, which the server does not inherit: the server's pipes are the runtime's own, and it inherits only stderr,
where all logs go. Every pipe speaks newline-delimited JSON, one message per line. When the IDE closes the runtime's
stdin, the runtime ends the server's, and the server returns at the end of its input. A server that exits by itself is
reported, and the plugin keeps running.

The binary is `target/release/svelte-hot` of the package, or the one `INTELLIJ_SVELTE_HOT` names. It is not
shipped; the sources are, and `prepare --dev` runs `cargo build --release --locked` in the package's folder when it is missing.

## The core

`hot-core` knows no editor and no framework. A server is a command line that fills a `Config`, with a `Profile` for
what a framework needs (export conditions, `package.json` entry fields, the script suffixes the host compiles, the
environment prefix and mode), and calls `hot_core::serve(config, input, output)`. Its host speaks the messages below
(`hot_core::protocol`), runs the modules and answers `compile`. `hot_core::run` is that command line for any profile;
`svelte-hot` is it with Svelte's, and nothing else. Another host depends on the core by path (`vscode-hot` of
vscode-svelte): its profile also names the `package.json` alias fields and the specifiers kept as written.

## Command line

`svelte-hot --root <project> --entry <file>`, and:

- `--hold <file>`: while the file exists every change waits, and `sync` does not wait for it; the batch goes out once
  the file is gone. The host that runs the modules writes it when it cannot take a change yet (`host-hot` holds the app
  while a changed wire builds and swaps in, and while it did not get in: held classes, a host that does not compile
  (`HostBuildFailed`); the app's runtime also keeps the old app until `runningProtocol` matches, `src/dev/server/host-protocol.ts`)
- `--framework <folder>`: the built framework when it is linked, not installed. Watched; a batch holding its changes
  waits for 500 ms of quiet
- `--watch <folder>` (repeatable): a folder outside the root whose edits are the project's too, such as a sibling
  package of a workspace
- `--ignore <name>` (repeatable): a directory name whose changes are not the project's, besides `node_modules`,
  `.git` and `target`
- `--alias <prefix>=<path>` (repeatable): the config's import aliases; `tsconfig.json` `paths` need nothing. An
  `import.meta.glob` pattern may start with one
- `--define <name>=<expression>` (repeatable): Vite's `define`, a global name, property chain or `typeof` of one and
  the expression oxc puts in its place in every served module
- `--target <engine>`: the engine the modules run in, as `node22.19`, `chrome138` or `es2025` (several with commas).
  `using` and `await using` are written for one that does not parse them; without the flag the code stays as it is
- `--module <specifier>=<file>` (repeatable): a specifier that names no package (`intellij-svelte:stylesheets`)

The entry is a file `prepare` writes into the output folder. `/a/b` is read from the project root unless it names a
file on disk.

## Messages

`tooling/crates/hot-core/tests/wire.json` holds one example of each; the Rust tests and `wire-mirror.test.ts` both
check it.

A module `id` is an absolute path with forward slashes, followed by the import's query when it had one. The server
answers `?raw` and `?url` itself; a file asked about in any other way goes to `compile`, its id with the query.
`code` is ESM JavaScript whose static and literal dynamic import specifiers, and the dependencies of
`import.meta.hot.accept`, the server has rewritten: a project module to its `id`; a dependency to
`external:<absolute file URL>`. JavaScript keeps its text but for those literals; TypeScript is printed again with an
inline source map. A project module is any file outside `node_modules`, a linked framework's `dist` included. A host
whose profile serves dependencies (`web-hot`) gets installed packages as project modules too, their `CommonJS` files
as `compile` requests.

- runtime: `{"type":"fetch","requestId":1,"id":"..."}`
- server: `{"type":"module","requestId":1,"id":"...","code":"..."}`
- server: `{"type":"failed","requestId":1,"message":"..."}`
- server: `{"type":"compile","requestId":1,"id":"<absolute path>","source":"..."}`; the runtime answers at once, even
  while a command runs
- runtime: `{"type":"compiled","requestId":1,"code":"..."}`
- runtime: `{"type":"compileFailed","requestId":1,"message":"..."}`
- Both answers may carry `"inputs":["<absolute path>"]`, the other files the code was made from (a build plugin's
  `addWatchFile`): once one's contents differ, the module is compiled again and updated. Only watched folders are seen
- `--adopt`: the runtime already runs the modules (this server replaces another), so no `start` is sent
- runtime, to a server started with `--adopt`:
  `{"type":"adopt","modules":[{"id":"...","code":"...","isSelfAccepting":true,"acceptedDependencies":[]}]}`: the server
  builds each to rebuild its graph, runs nothing again, and updates only those whose code now differs
- server: `{"type":"start","entry":"..."}` once
- server: `{"type":"update","boundaries":[{"id":"...","acceptedBy":"..."}],"invalidated":["id"],"modules":[...]}`:
  drop `invalidated` from the cache, take `modules` (`{"id","code"}`) as the current code, import each boundary `id`
  again, and run the accept callbacks with the new module: the old version's own when `acceptedBy` is `id`, else
  those `acceptedBy` registered for that dependency
- server: `{"type":"restart","invalidated":["id"],"modules":[...]}`: no boundary; run dispose callbacks, drop them,
  import the entry again
- The runtime applies a `restart` the same way while the plugin runs: the entry runs again and updates the running
  plugin in place (`src/dev/server/live/live-plugin.ts`)
- runtime: `{"type":"sync","requestId":1}`; server: `{"type":"synced","requestId":1}` once every change seen before
  the `sync` has had its command sent. The runtime holds a request of the IDE until then and until its commands ran
- runtime: `{"type":"accepts","id":"..."}` for `import.meta.hot.accept()` (self-accepting), with
  `"dependency":"..."` for `accept(dependency, callback)`
- runtime: `{"type":"invalidate","id":"..."}`: the server continues propagation to the importers
- runtime: `{"type":"changed","ids":["..."]}`: packages those modules import were installed again; the server builds
  and runs them again as it does an edited file
- runtime: `{"type":"broken"}`: the running modules threw outside a command; the next change is a restart of all
- runtime: `{"type":"applied","isOk":true}` or `{"type":"applied","isOk":false,"message":"..."}`; a failed command
  leaves the previous modules running

A command goes once every module it invalidates is built, with their code. One that fails to build is left out: the
runtime fetches it and gets `failed`. The server does not wait for an answer to `compile` before it reads other
events; one with no answer for 60 s fails its module.

Changes wait while a command is unanswered (10 s with nothing happening gives up). What a failed command changed is
sent again with the next change; when the entry never ran, the next change restarts.

`import.meta.hot` offers `accept(callback?)`, `accept(dependencies, callback?)`, `dispose(callback)`, `data`
(survives swaps) and `invalidate()`.

A boundary is the nearest module that accepts the change walking from the changed file up its importers: its own
updates (compiled Svelte components do), or an importer those of that dependency. A path that reaches the entry
without one means `restart`.

## What the server builds itself

| Import                  | Module                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `.ts`, `.tsx`, `.mts`   | types and JSX stripped (`jsxImportSource` of the `tsconfig.json`), source map      |
| `.js`, `.mjs`           | as written                                                                         |
| any file with `?raw`    | its text as the default export                                                     |
| any file with `?url`    | its absolute path as the default export, as an `assets/` import is                 |
| `import.meta.glob(...)` | relative and `/` patterns, `!` ones, and the options `eager`, `import` and `query` |
| `import.meta.env`       | `MODE`, `DEV`, `PROD`, `SSR`, `BASE_URL`, and `VITE_*` of `.env*` and the process  |

A new or removed file that changes what a glob matches, and an edit of a `.env*` file that changes the environment,
update the modules that read them.

## What the runtime compiles

| File                       | ESM                                                                         |
| -------------------------- | --------------------------------------------------------------------------- |
| `.svelte`                  | client build, `dev`, `hmr`, source map; `<style>` registers itself          |
| `.svelte.js`, `.svelte.ts` | `compileModule` with a source map; types are blanked, so positions hold     |
| `.css`                     | a module that registers the stylesheet and imports its `@import`s           |
| a file under `assets/`     | its absolute path as the default export                                     |
| `.json`                    | the value as the default export, and a named export per key that can be one |
| anything else              | `compileFailed`                                                             |

It compiles with the **project's** `svelte/compiler`.

Dependencies are imported natively by the runtime, so there is exactly one copy of each, `svelte` included, resolved
from the project root with the conditions `development`, `browser`, `svelte`, `module`, `import`, `default`, and
with the package's edits of Svelte's runtime (`src/vite/loader.ts`). A dependency's extensionless and folder imports
and its JSON imports without `with { type: "json" }` load as a bundler would (`loading/dependency-hooks.ts`).

A project module's version is loaded as its file URL with `?svelte-hot=<n>`. Node never forgets a loaded URL, so
replaced versions stay in memory until the process ends.

## Differences from Vite

- Import queries other than `?raw` and `?url` mean nothing to `svelte-hot`'s compiler; `?url` is a file path, not a
  served URL
- `import.meta.glob` takes no alias patterns, no `base`, and no object `query`
- A `.svelte.ts` module may only use erasable TypeScript, as in the package's other engines
- A config's `vite` options beyond `resolve.alias` are refused

## Fixture

`tooling/fixture/`: `main.ts` (entry) mounts nothing in a DOM; it imports `format.ts` and `counter.svelte.ts` and logs.
`Panel.svelte` is compiled but only needs to load. Edits to `format.ts` (self-accepting) must swap and keep
`import.meta.hot.data`. `src/dev/native/fake-server.test.ts` plays the server for the runtime.

## web-hot: browser pages

`web-hot` (`crates/web-hot`) serves web view pages. It runs one core per page, in process, speaking the messages above,
and is the core's host: it compiles (`.svelte` and rune modules with the project's Svelte, in a Node child; stylesheets,
JSON and assets itself), serves modules over HTTP and pushes updates to the open pages, which are never reloaded.

`web-hot --root <project> --pages <folder> --port <n>`, and `--alias`, `--define` (also applied to the pre-bundled
dependencies), `--watch`, `--public <folder>`,
`--route <url suffix>=<file>`, `--node <executable>`. It listens on both loopback addresses, prints its origin once it
does, and ends when its input ends. A line `public <path>` on its input says that the public file at that path from the
public folder changed: the open pages fetch it again where they show it.

| URL                      | Answer                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------- |
| `/<script under pages>`  | A bootstrap that starts `browser/client.js` for that entry                             |
| `/<other file>`          | The file under `--pages`, else under `--public`                                        |
| `/@m/<page>/<path>?v=`   | A module of a page: imports are URLs, `import.meta.hot` is its own                     |
| `/@dep/<chunk>`          | `CommonJS` dependencies, pre-bundled together by Rolldown into ESM                     |
| `/@file/<path>`          | A file of the project named by a stylesheet or an asset import                         |
| `/@web-hot/events?path=` | Server-sent events: `hello` (instance, page, entry URL), `update`, `restart`, `public` |
| `/@web-hot/message`      | A page's `accepts`, `applied`, `invalidate` and `broken`                               |

- Only local `Host` names, and only web view or local origins, are answered; only the project's files are read
- A command with a module that does not build is not sent: the pages keep what runs
- A module that imports `mount` from `svelte` is its own boundary: it mounts again, typed text kept, and every
  component is loaded afresh for the new mount. What is shown is unmounted only once the new mount is up, so code that
  fails to run leaves the page as it was
- A server started again under an open page runs the page's entry anew in it
- A dependency added during a run is bundled then; if it shares code that changed chunks, the open page may hold two
  copies until the user reloads it (the server says so)
- ES modules and `.svelte` files of installed packages are served as the project's are, so an edit of one swaps in. An
  edit inside a `CommonJS` package bundles the page's `CommonJS` dependencies again
- Imports of names from a `CommonJS` package, `export * from` one included, read its default export; the names an
  `export *` gives are those the package has when the Node child loads it
- `.module.css` (and `.scss`, `.sass`) names stay current in an importer as they change; plain `.scss`, `.sass` and
  `.mdx` compile with the project's `sass` and `@mdx-js/mdx`
- Every stylesheet goes one way (`src/serve/assets/css.rs`), whether it is a `.css` file, a CSS module, the `<style>` of
  a component or a sheet imported with `{ type: "css" }`: the `--transform` first, which is given a component's scoped
  styles as `App.svelte.css`, then its addresses made the server's and its `@import`s parts of it. A transform answers
  `{ css, inputs }`, with `names` (what each name of a CSS module became) when it scoped them; without `names` the
  project's own Vite scopes a CSS module, and web-hot itself when the project has none. `{ error, inputs }`, or an error
  with `inputs`, says what to watch until the file is mended
- A style is in the page when its module runs, and once all ran the styles stand in the order of the modules, each after
  what it imports, as in a build: `globalThis.webHot` is told each module's imports (`browser/styles.js`). The style of a
  module nothing imports any more leaves the page
- `with { type: "css" }` gives one `CSSStyleSheet` for as long as the page lives, `with { type: "json" }` a default export
  alone. Both are forms (`?type=`) of the module the core knows. A file imported by a computed path keeps its attribute,
  and the server answers what the browser then asks for (`Sec-Fetch-Dest`)
- The address of a file a stylesheet or an import names says its version, so an edit of an image shows

## Fingerprint

`<server> fingerprint --root <project> --entry <file> --input <file>... [--alias <prefix>=<path>]` prints one line,
a hexadecimal fingerprint of what the inputs' exported values are made from, and ends. It covers every module the
inputs reach and what each imports, and the declarations those exports take, followed across modules; a function's
body counts only when the function is called while a module loads, as is every function given to `defineGrammar`, and a
component's instance script only for what it imports. A build step that depends on those values runs again when the line differs.

## The runtime's own code in a run

`src/dev/native/engine/engine.ts` (the graph's behavior in `graph-engine.ts`, `swap.ts`, `hot.ts`) holds nothing: the
state is `graph-state.ts`'s, created once, and the Node hooks and the `import.meta.hot` global the graph registers call
the newest engine on each use. An edit in the folder imports `engine.ts` again; `loading/engine-module.ts` refuses a module
that is no engine or whose `GRAPH_STATE_SHAPE` differs from the state the run holds (the previous engine keeps running
and says why). The process wiring (`host.ts`, `runtime.ts`, the supervisors, timer tracking) and the protocol's
message shapes wait for the next run: they own open pipes, registered hooks and child processes that a second copy of
the code could not take over.

## host-hot: the dev loop

The generated host's classes are in a package of the plugin's own, `com.avi12.intellijsvelte.p_<name>_<hash of the id>`
(`tooling/crates/toolchain/src/host_project/namespace.rs`): the platform keys a service by its class name, so two plugins must not share one.
Files stay at their paths, and `dev.hot` stays shared.

`host-hot` (`crates/host-hot`) is the long-running part of `intellij-svelte dev`. The CLI starts it under
`intellij-dev` (`crates/intellij-dev`) and waits:
`intellij-dev <dev|pages> --server <program> [--workspace <folder> [--rebuild-server] [--rebuild-self]] -- <arguments>`.

- `intellij-dev` runs the server (`host-hot` for `dev`, `web-hot` for `pages`) from a copy in `target/dev-run`; the end
  of its input ends the server, and it ends with the server's exit code
- An edit under `tooling/crates` builds the server again after 500 ms of quiet; a new binary replaces the one that runs,
  which is gone before the next starts. A replaced `host-hot` is started with `--adopt`, a supervised one with
  `--supervised`: the end of its input asks it to hand over
- An edit of `intellij-dev`'s own crates (`intellij-dev`, `handover`) builds it again (the running names are renamed
  aside on Windows), stops the server and runs the new one with `--successor`, which the old one waits for
- `dev`'s flags that exclude each other (`--sandbox` with `--attach`, `--open` without `--sandbox`) are refused here

The loop's command line is `host-hot --cli <dist/cli/main.js> [--node <node>]` and the flags of `dev`. It runs `dev ... --report <file>` once and
`prepare --dev ... --report <file>` after an edit; `crates/host-hot/tests/report.json` shows what those write.

- A file counts only when its bytes differ from what was last seen; a batch is due after 400 ms of quiet, 4 s at most
- One build runs at a time; edits made meanwhile make one more run
- The host is regenerated only when `hot-core`'s fingerprint differs, or a file that is no source changed
- An IDE counts as running when its hot-swap agent touched `alive` lately or holds `owner.lock`, else when a process
  runs from its `bin` folder; no process is started to find out
- Beside the developer's own IDE every child runs below normal priority, and Gradle is always asked the same priority

### The test IDE of several plugins

Your own IDE has one agent line, whose option is a path list of exchange folders, one per plugin:
`<settings>/intellij-svelte-hotswap/<plugin name>`. The agent watches each as its own, so results and hand-overs never
cross between plugins; `dev` adds its plugin's folder to the line without replacing the others.

`dev --sandbox` runs every plugin in one IDE per version, whose config, system and log folders are in the test IDE
folder (`tooling/crates/toolchain/src/environment/test_ide.rs`, the property `intellij.svelte.testIde`).

- The plugin's exchange folder has a live agent: rejoin. The classes are swapped and the host applies every file; no
  jar the IDE loaded is written
- Else the agent holds `ide.lock` of the folder: join. `host-hot` builds the plugin into its own sandbox folder,
  rewrites its jar, and writes `guests/<plugin name>`: its exchange folder, plugin folder and, with `--open`, a
  project. The agent watches that exchange folder as its own; the host of the plugin the IDE started with loads the
  plugin folder (`dev/internal/InternalPluginLoading.kt`) and answers `ok` or why not in `loaded.txt`
- Else start: Gradle's `testIdeLaunch` writes the command of `runIde` into `build/test-ide`, and `host-hot` starts it as
  a process of its own, so that ending `dev` leaves the IDE. It starts without `idea.auto.reload.plugins`, which
  `runIde` adds as it runs: the IDE never reloads a plugin by itself
- The agent swaps into the class loader of the plugin folder that holds the exchange's jar, since every plugin has host
  classes of the same names
- A development jar's `intellij-svelte-attach.properties` wins over the IDE's system properties, which are those of
  the plugin it started with

### Swapping classes into a running IDE

The loop compares the built jar with the jar the running classes come from: `next.jar` of the exchange folder when it
is newer than the installed jar (the agent installs it then, at the IDE's start), else the installed one. The JVM is only ever asked to change method bodies:
enhanced class redefinition has crashed the IDE, so no run starts with it.

- A reshaped class comes under a new name (`p.C$$v1`), with every class that names it redefined to name it. The apply
  request's `redefined` map makes the host register again every contribution that names it, which makes its objects
  anew: that is how a class with fields, and a new field on an object, apply live. What its old objects held is lost,
  as when the contribution is disposed and registered again; the old objects keep their old code until then
- A reshaped interface is the exception: `p.I` stays the name of the type, and the new version `p.I$$v1` extends it
  (and the version before it), because the JVM cannot change what a class implements and an object made before the swap
  implements only `p.I` (`fields/family.rs`). Descriptors, class headers, `instanceof`, `checkcast` and class literals keep
  `p.I`, so the implementers redefine in place with their fields and living objects, and a check by `p.I` still sees
  every object. A static member, and an instance method only the new version declares, is reached through the version
  that has it (`getstatic p.I$$v1.Companion`); an instance method `p.I` declares stays on `p.I`. A class made after the
  swap implements the newest version. What waits: a class that gains an interface or a method of `p.I` it must
  implement is reshaped as before, and the old objects lack the methods only the new version declares. A class
  (not an interface) that is renamed still hides its old objects from a check by its name. A static final field that
  holds the one instance of a nested class with no state of its own (a Kotlin companion) is no state that blocks a rename
- That holds when a contribution of `intellij-svelte-dev.json` names the class (or the outermost class it is nested in).
  A class with state that none names is held, with the reason and the field: nothing could make its objects again.
  So is a class that uses what only a held class would bring. The jar handed to the agent is the built one with the
  held classes as they run

### Fields of a running class

A development jar is rewritten before an IDE loads it (`jvm/classes/fields.rs`), so that a field can be added,
removed or retyped on an object that lives. The JVM still only ever changes method bodies. A built plugin is never
rewritten, and `--no-hot-fields` turns the rewrite off.

- The private instance fields of each class leave it for one, `$$hot`. Each `getfield` and `putfield` becomes an
  `invokestatic` of the same length and stack effect, so no jump or stack map moves. The call goes to a class
  generated per field (`p.C$$hot$name$<type hash>`), which holds a `HotSlot` (`host/src/hot`)
- A method that only reaches such a field goes too, and its callers call the field's class: Kotlin's `access$`
  bridges, the private getter of a `by` property, and the plain accessors of a final class none of whose supertypes is
  the platform's
- The class lists its fields in an attribute the JVM ignores. A field the running classes do not list is late: its
  class carries the constructor statement that stores it, moved into a hidden nest mate of the owner, which runs on a
  living object at the swap (see "Objects that live" below), or on its first read of the field if that comes first. A
  constructor parameter the statement reads is read back from the field that kept it; a field only a parameter gives (a
  constructor property added or retyped) has no value for living objects
- A statement that cannot be moved (it reads a parameter no field kept or a local of the constructor, shares a branch,
  loop or `try` with other statements, is assigned more than once, differs between constructors, or uses a member the
  class inherits) does not hold the class. Living objects start with the default of the type (null, zero, false) and
  `dev` says so in a note, naming the class, the field and why; a type that allows no null (a Kotlin reference without
  `?`) would fail where it is read, so that class comes under a new name instead and only objects made after the swap use it. An object made after the swap has the value
- Private static fields, which are those of an `object`, a companion and a file (including a `by` property's
  `x$delegate` and the array Kotlin keeps of delegated properties, whose name carries a hash of the class so that a
  build that changes the class has it made again), and the public `Companion` and `INSTANCE` fields, move too: a `getstatic` or `putstatic`
  becomes a call of the field's accessor (`()T` and `(T)V`), and the slot keeps the value on the class (a
  `ClassValue`). A static field added later is given the statement `<clinit>` stores it with, on its first read. A
  class keeps the class initializer it runs with: one the build adds is left out, and one it drops stays empty
- A `by lazy` delegate (`x$delegate` of type `kotlin.Lazy`), a `HostSettings.derived` one (`DerivedSetting`, a cache of
  a value read from the settings) and the array of delegated properties are state a new class
  derives again, so a class whose only state they are comes under a new name and swaps; a delegate of another type
  (`Delegates.observable`) may keep a value and still waits
- Stay as the sources have them, so a change to one waits or renames as before: constants and the compiler's own
  static fields (`$VALUES`, `INSTANCE`); non-private and annotated fields; fields a constructor stores before
  `super()`; interfaces; and classes that are `Serializable` or use `com.intellij.util.xmlb` annotations
- A class that runs keeps the method table it runs with (`jvm/classes/fields/methods.rs`, runtime `HotMethod`). An
  added method's body becomes a hidden nest mate of its class, calls go to it through a generated class and
  `invokedynamic`, a removed method stays as a stub, and a new override of a plugin method turns the body the JVM
  dispatches to into a dispatch over the receiver
- Code the build no longer has may still run and call a removed method, such as a lambda a living object holds. A stub
  whose method now only returns something else calls the new one and converts the answer. One whose parameters changed
  has nothing to call: it leaves what it overrode, or throws
- Every swap ends with a live app. The host hears of it by the agent's answer (`result.txt`), which `dev` carries over
  into the folder the host reads: in the developer's own IDE the agent answers in another (`jvm/attach/exchange.rs`), and
  the files the runtime reads (`wake.txt`, `platform-overrides.txt`) go to the host's folder too. The host then makes the
  handlers of the app's requests again (`HostService.codeSwapped`), as those it had may be lambdas of the old code and
  know no new request; what they hold lives in the project's `HandlerState`, so what is open stays
  (`src/pipeline/host/host-handlers.test.ts` keeps it there). An app that failed, or that greeted the host of another
  protocol version, is started again 10 s later unless it came back by itself: only its Node process, never the IDE
- The host writes how the app of each open project is doing into `apps.json` of its folder, and `status` says it
  (`app running in shop`, `app DOWN in shop: ...`): a swap that went well says nothing of an app that is dead
- A method the platform or the JDK calls itself (the build lists those in `intellij-svelte-overrides.txt`) is added
  the same way, and `dev` writes `platform-overrides.txt` into the exchange folder beside it. The runtime
  (`HotOverrides`, run each tick) registers each by the class that gained it in a function kept under a system
  property, and patches the declaring platform method once with ASM through the JVM's own attach (`HotPatches`,
  `HotInstrumentation`): its first instructions ask for a body for the receiver and run it, and otherwise fall
  through. That is a body-only change, so it applies on living objects. `super.m()` from the new body skips the ask
  once. Not covered: a method of an interface the platform calls on a lambda or a class it never extended, and an
  abstract method (the class had to implement it already)
- A statement a constructor gains (an `init` block, a call in a property's initializer) moves into a group, a class
  per statement (`C$hot$g<hash>`) that the constructor calls where the statement stood, and that an object that lived
  before the build runs, once, at the swap (`HotGroups`, `fields/groups.rs`). A group stays for the run, so the next
  build still sends its constructor there. Left alone, with a note: a statement under 4 bytes, one with a branch or a
  write to a local, one that stores a field (that field's own to move), and a statement the build changes (a new group,
  which runs again on objects that live). Removing a statement undoes nothing
- Objects that live (`fields/life.rs`, runtime `HotInstances`): each constructor that calls `super` reports its object,
  right after it, to a class generated per class (`C$$hot$life`, whose `born` marks the statements as run and the late
  fields as the constructor's to fill), and the runtime keeps a weak reference to it. Once the agent took a build,
  `dev` writes `wake.txt` into the exchange folder, the classes that have a group or a late field, and the host runs on
  the UI thread, outside any modal dialog, what each of their objects has not run yet. An object nothing holds that the
  garbage collector has not taken yet is one of them. Left to their first use of a field instead: values (classes that declare `equals` and
  `hashCode`, records, enums), what the compiler makes for a lambda or a coroutine, an object a constructor added during
  the run made, and objects made before the IDE ran a build that reports them. An `object`'s new `init` statement is in
  its class initializer, and never runs
- An added `const val` is left out of the class, whose users hold the value. What a class itself holds (its static
  fields) never holds it: a reshaped class that does not move them comes under a new name, its class initializer runs
  again, and `dev` names the static fields that start over (`hold/rename.rs`, `restarted`). Only what its objects hold,
  and an enum's constants, keep a class from a new name
- An enum that runs may gain constants (`fields/enums.rs`, runtime `HotEnum`). Each added one is kept in a slot, as a
  late static field is. `values`, `valueOf`, `entries` and every read of it first append it to the enum's values, with the
  next ordinal whatever the sources' order is, so the constants that live keep theirs. Each `$WhenMappings` table over
  that enum comes as a new class. An `EnumMap` or `EnumSet` made before the swap has no room for an added constant.
  A removed constant waits (see "What waits")
- A class that runs may gain a constructor, or change one's signature (`fields/methods/ctor.rs`, runtime
  `HotConstructors`). The JVM cannot add one, so the class loses the new `<init>` and its construction sites change in
  place: `new C; dup; args; invokespecial C.<init>(d)` becomes a null, the `dup` and a call of a generated factory
  (`C$$hot$n$new$..`), which keeps every length, jump and frame (the frames' `new` becomes `null`). The factory runs what
  the constructor does before its super call as a nest mate that answers the arguments of that call, makes the object
  through the superclass's constructor alone (`ReflectionFactory.newConstructorForSerialization`, so no constructor of `C`
  is needed), and runs the rest of the constructor as a second nest mate. A constructor that calls `this(..)` makes its
  object through that one, which is a real constructor or has a factory of its own (Kotlin's default arguments). Objects
  that live keep their class and stay valid; a field the new constructor stores from a parameter is the default of its type
  on them, and `dev` says so. Stays as before (the class is renamed when it holds no state, else it waits): a constructor
  the platform calls (a class a contribution names), a `super(..)` or `this(..)` call of a constructor the class keeps or
  that a subclass makes, a branch, handler or stack map frame before the super call, an enum, an abstract class
- A member whose visibility changed keeps the running one in the class the JVM gets (it checks visibility only when a
  use is linked, and every use is swapped with it)
- A `$WhenMappings` table that gained or lost a mapping comes as a new class, as a table over a grown enum does
- A build is brought up to date for classes an older rewrite made: a field the running class still holds itself (a
  private static field, before statics moved) stays in its class, and is not moved

### What applies live, and what waits

`cargo test -p host-hot corpus -- --ignored` (`bun run verify:hotswap`) compiles each pair below with the host's
Kotlin version and asks the planner for no held class; it is the list of record, in `jvm/classes/corpus/`. Every kind
is live except:

| Kind of edit                                                                                                                                                                                                                                                                                                | Outcome                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Body, method, field, property, delegate, constructor, data class, sealed, interface, abstract, nested, lambda, inline, object, file, annotation, generic, rename, move, delete, suspend, synchronized                                                                                                       | live                                                                                                                                                                                                                                                                                                                                                                                                |
| A field whose first value cannot be replayed                                                                                                                                                                                                                                                                | live; living objects start null or zero, with a note (a type that does not allow null: the class comes under a new name)                                                                                                                                                                                                                                                                            |
| A constructor, `init` block or default argument added                                                                                                                                                                                                                                                       | live (factory, group)                                                                                                                                                                                                                                                                                                                                                                               |
| A reshaped class the JVM cannot redefine: an enum that loses a constant or changes a constructor, a Java class that gains or loses a nested class or gains a non-private field, a class that gains its first `companion object` or becomes an `object`, a `Serializable` or `xmlb` class that gains a field | live under a new class name (`hold/rename.rs`), whatever its objects hold. Its callers follow the name; a contribution that names it registers again with new objects, and any other living object keeps the old class until it is replaced. `dev` prints one note naming the class and what starts over (instance fields, an enum's constants, static fields). Nothing of this waits for a restart |

No code edit takes a restart: a class either swaps or comes under a new name, with a note when state starts over. A restart stays only for causes that are not code: no hot-swap agent, a silent host, a build script `dev` cannot apply (`settings.gradle.kts`).

A swap is one JVMTI `RedefineClasses` call over every changed class, which HotSpot verifies as a whole before it
applies any. When it refuses the batch, the agent (`tooling/crates/hotswap-agent/src/swap.rs`) redefines each class
alone, and a class it cannot define (a supertype the plugin's loader cannot see) or redefine is held with the JVM's
reason, as is every changed class whose constant pool names it (`references.rs`); everything else swaps. The answer
names each held class on a `held` line, `dev` prints them and raises them in the problem feed (`host-swap`), and both
keep them at their running version, so every later build tries them again.

A class of the host that extends one of a content module (Search Everywhere's `SeItem`, `SeTab`) defines only into a
loader made with that module: the jar depends on the modules the host's classes extend (`contentModules`,
`src/toolchain/descriptor/descriptor.ts`) and a kind names the ones it needs (`pluginXml.modules`). The platform links
a plugin's loaders only as it loads the plugin, so a module dependency the jar gains reaches an IDE that already runs
at its next start, and until then the classes that need it are held, never the rest.

### What applies live on the plugin side

The mechanism of each is in `CLAUDE.md` ("Dev reload"); the tests named are the ones that exist today, and a kind with
no test named has none of its own yet.

| Edit                                                                                                                     | How it applies                                                                                                                                        | Covered by                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Svelte component, `.svelte.ts` / `.svelte.js` module, plain TS module                                                    | `svelte-hot` compiles it, the runtime swaps the module (an edit that reaches the entry runs the entry again and hands open modules their new version) | `src/dev/native/engine/engine.test.ts`, `fake-server.test.ts`, `tooling/crates/hot-core` (`session/tests/matrix.rs`: body, added, removed and renamed file of each of `.ts`, `.svelte`, `.svelte.ts`, accepting or reaching the entry), `svelte-hot` |
| A module's timers, dependencies                                                                                          | Old timers are cleared; a dependency change is resolved again                                                                                         | `loading/timers.test.ts`, `dependency-*.test.ts`                                                                                                                                                                                                     |
| CSS, styles, the style engine's catalog                                                                                  | Recompiled by `style-engine` and applied to the running renderer                                                                                      | `tooling/crates/web-hot/src/app/tests/styles.rs`                                                                                                                                                                                                     |
| Assets under `public/`, icons, settings, themes, colour schemes, languages, run configurations                           | Written to the running plugin and registered or read again by the host (`Action::Apply`, `Action::Live`)                                              | `src/dev/native/watch/asset-watch.test.ts`, `host/plan/tests.rs`                                                                                                                                                                                     |
| `plugin.xml`                                                                                                             | Dynamic points and contributions diff and register live; identity changes are said and stop nothing; a new non-dynamic point is the one restart       | `host/plan/tests.rs`, `host/descriptor.rs`                                                                                                                                                                                                           |
| Host Kotlin or Java in any `src/<set>/kotlin` or `java` folder, `gradle.properties`, `build.gradle.kts`, applied scripts | Rebuilt and swapped (the table above)                                                                                                                 | `host/plan/tests.rs`, the corpus                                                                                                                                                                                                                     |
| `intellij-svelte.config.ts`, new or removed entrypoint files, package dependencies                                       | The server resolves them again and the dev loop rebuilds the manifest and descriptor                                                                  | `src/cli/dev/dev-contract.test.ts`                                                                                                                                                                                                                   |
| Rust crates of an addon (`style-engine`, `runtime-addon`, `devices-addon`), the dev servers' own crates                  | Rebuilt and swapped in by what runs them (`--adopt`, `handover`)                                                                                      | `tooling/crates/handover`, `intellij-dev`                                                                                                                                                                                                            |
| The built framework (`dist`) rewritten by `bun run build`                                                                | One batch once the files have been quiet for 500 ms (`FRAMEWORK_QUIET`); a half-written build never reaches the plugin                                | `hot-core` `files/watch.rs` `a_framework_rebuild_with_pauses_is_one_batch_after_it_has_been_quiet`                                                                                                                                                   |
| The framework's own `package.json` scripts and crates' `Cargo.toml`                                                      | Not applied: `dev` says so once, with the step (`src/dev/reload/restart-inputs.ts`)                                                                   | `restart-inputs.test.ts`                                                                                                                                                                                                                             |

### What applies live: completion and documentation

Each source of a suggestion or of a documentation page, what a `dev` run did before, and what it does now. None of
them reloads the plugin, an editor or a popup that is open.

| Source                                                                       | Before                                                                                          | After                                                                                                                                                                                                                                                                                                                                                                         | Covered by                                                                                      |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A completion or hover provider in the plugin's TypeScript                    | Live: the provider tables are filled again and `refreshProviders` tells the host                | Same. The host keeps no completion result (every request goes to the app, `HostCompletionContributor`); a hover answer is cached under a stamp that carries the refresh count (of the provider, when `refreshProviders` names one), so the next question asks again; a refresh of a whole kind closes open popups, one that names a provider leaves them until the next hover | `src/dev/server/providers.test.ts` (folding and completion edited in place), `EditorRefresh.kt` |
| The plugin's web-types JSON (`polySymbols.webTypes`, its `source` file)      | Live in the descriptor split: the stamp of the file changes, the host registers the point again | Same. The platform drops what it loaded on a change of the point's extensions (`WebTypesEmbeddedDefinitionsLoader` listens, and the Node registry schedules a refresh), so no call of ours is needed                                                                                                                                                                          | `tooling/crates/toolchain/tests/descriptor/resources.rs` (a web-types file stamps its point)    |
| Data a plugin generates into a resource (such as a web-types file it builds) | As above: the resource is the file                                                              | As above                                                                                                                                                                                                                                                                                                                                                                      | same                                                                                            |
| Kotlin host providers of completion and documentation                        | Classes swapped; no cache of results exists in them                                             | Same; `CompletionDocumentationProvider` reads the row it is given, `KeywordLookupElement` and `EnrichedLookupElement` live as long as one popup                                                                                                                                                                                                                               | the corpus (`bun run verify:hotswap`), `CssKeywordDocsTest`                                     |
| `css-keywords.json`, the table of CSS keyword pages                          | Read once from the jar (`by lazy`): an edit waited for a restart                                | In a `dev` run read from the resources folder on disk (`DevResources.file`) and again when its modified time or size changes (`DiskTable`); outside one, the jar's                                                                                                                                                                                                            | `CssKeywordDocsTest` (a table on disk is read again when the file changes)                      |

Limits: the keyword pages know the generic font families but not the names of installed fonts; an open completion list
keeps the rows it was built with until the next keystroke asks again.

### Update source of a plugin run by `dev`

The IDE's updater (`PluginsMissingUpdateSourceNotifier`, internal API) warns about every loaded, non-bundled plugin that has no entry in `options/pluginUpdateSources.xml`; plugin.xml has no attribute to opt out. The dev host (`dev/internal/InternalUpdateSource.kt`, compiled into development runs only) writes the Marketplace entry when it starts, if none exists; it persists, so the warning ends from the next IDE start and the running one is not touched.

### Which path an edit of each kind takes

`src/pipeline/kinds/live-path.test.ts` names every entrypoint kind as a provider kind (swapped into its table in the
running process), a hot-update kind (the entry's `hotUpdates` statement) or an entry kind (the generated entry imports
it, so an edit runs the changed chain again in the same process); a kind in none of them fails the test. Adding,
removing and renaming a file of any kind rewrites the entry or the provider glob and the descriptor, which the planner
applies (`host/plan/tests.rs`, `every_resource_a_plugin_edit_writes_applies_live_in_a_sandbox`).

State policy of a run: an edit of a component keeps what the user typed, clicked and scrolled (`src/dev/state`). A
`.svelte.ts` module is run again when an edit reaches it, so its `$state` starts from the new initial value
(`fake-server.test.ts`, "makes a rune module's state again"); what a component holds in its own `$state` is kept, as
the component's instance is. Component template, script and style edits are each compiled and swapped in the same file.

Dependencies and pages: a dependency added, upgraded (its `main` moves) or removed with its import is taken live by the
module that imports it (`hot-core` `session/tests/dependencies.rs`); a page of `web-hot` is only ever sent `update` or
`restart`, never a reload (`web-hot` `app/tests.rs`, `a_page_is_never_told_to_reload_whether_or_not_a_module_accepts_the_edit`).

### Anonymous classes

The compiler numbers anonymous classes in source order, so before a build is compared with what runs, each is given the
number of the running class it is most like, with the same supertypes; one with no counterpart gets an unused number
(`jvm/classes/anonymous.rs`).

### Libraries

A development jar lists the jars the plugin runs with in `intellij-svelte-libraries.txt`. Before the agent defines
classes it adds to the plugin's class loader the ones it was made without (`HotSwapLibraries`).

### Assets and a framework that does not build

A development run reads `public/` and `assets/` from the project. The runtime watches both and sends the image
attributes naming a changed file again (`src/dev/native/watch/asset-watch.ts`), so a file written after the code that names it
still shows. `host-hot` also copies each added, changed or removed file of both into the `app` folder of the host
project, the sandbox and the installed plugin (`session/assets.rs`), as the watcher reports it and ahead of any build.
A change the running IDE takes without a build still builds the sandbox afterwards, so the installed plugin gets it at
the IDE's next start. Preparing refuses a `host/` whose protocol version differs from the built `dist`.

IDE notices are classified by `Reason::cause` (`host/failure/cause.rs`); a request's `notice` carries `key` (the cause), and
`title` and `text`, or `isClear`. A notice replaces the balloon with its key, a clear removes it (`dev/exchange/DevNotices.kt`):

| Cause               | Reasons                                                                                                          | Balloon                                                                                                                                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build` (transient) | `UserCodeFailed`, `FrameworkBuildFailed`                                                                         | Only after the error lasts 10 s (`BUILD_ERROR_DELAY`): "Build error in <file>" with the first error line, updated in place, cleared when a build succeeds (console: "Build recovered"). The console prints every failure at once |
| `held`              | `ClassesHeld`, `HostMoved`, `ApiMissing`, `RedefinitionUnsupported`, `BuildSettingsChanged`, `DescriptorChanged` | At once: "Hot swap held: restart needed", the structural reason and the one step; cleared when a later swap takes the host                                                                                                       |
| `internal`          | `ApplyFailed`, `AgentUnavailable`, `AgentSilent`, `ReflectionDenied`, `RedefinitionFailed`, `HostSilent`         | At once: "Dev server problem", cleared like `held`                                                                                                                                                                               |

`PluginNotLoaded` shows none: the agent answers before the IDE has loaded the plugin, so the swap stays due and is tried
again after 5 s, then after pauses that double up to a minute (`session/restart.rs`).

## runtime-addon: the Node addon every plugin ships

It holds the style engine (`crates/style-engine`). `src/renderer/engine-styler.ts` buffers the renderer's changes and
crosses into it once per flush; after a swap it rebuilds the engine from a snapshot of the surfaces' trees, the sheets, the
environment and the reported sizes and states, so a rebuilt engine needs no reload.

`crates/runtime-addon` is a napi-rs `cdylib` the plugin's Node process loads (`src/native-addon/`); unlike the servers
it ships. Plugin code reads it through `runtimeAddon()` of `intellij-svelte/native-addon` on every use and rebuilds what
it derived from it in `onAddonSwap(listener)`: state the addon holds is a cache, rebuilt from the plugin's own data.

- Shipped: `.github/workflows/native-addons.yml` builds `runtime-addon.<platform>-<arch>.node` and the build's
  `toolchain-addon.<platform>-<arch>.node` for Windows, macOS and Linux on x64 and arm64; `bun run release:prebuilt`
  puts them in `native/prebuilt/` of the package. `prepare` copies every one there
  into `app/native/` beside `app/main.mjs`, and builds this machine's with cargo when the package holds none. The
  loader opens `native/<file>` beside the file Node runs, or the file `INTELLIJ_SVELTE_ADDON` names
- Dev: `prepare --dev` builds `target/release/<library>` with `cargo build --release --locked` when it is missing or
  older than its sources (cargo's dep-info, the manifests, the lock file) and names it, or the prebuilt one when there
  is no build, in the dev entry; a linked framework's `dev` prepares again when a crate changes; `startDevelopmentServer` loads it before the plugin's modules run
- Swap: the seam is the addon's own build output, not the svelte-hot protocol. The server ignores `target` and the
  addon is no module of the graph, so no message carries it; instead the runtime watches the library's folder, and
  300 ms after cargo last wrote it, when its content hash differs, copies it to
  `<tmp>/intellij-svelte-addon/runtime-addon-<hash>.node`, opens that with `process.dlopen`, checks its exports, makes
  it current and calls the listeners. Node never unloads a `.node` and Windows locks a loaded one; a copy per build
  sidesteps both, so cargo always writes freely and the old build stays loaded, unused. A build that does not load is
  reported and the previous one keeps running. Nothing reloads: not the plugin, the IDE or Node. Run
  `cargo build --release -p runtime-addon` (or `cargo watch` doing that) in the framework's folder beside `intellij-svelte dev`

## Advice from plugin code

Plugin code reports a warning to the problem feed with `reportAdvice` (`src/dev/problems/report.ts`): in a `dev` run (the manifest variable is set) it writes one line, `@intellij-svelte/problem {"state":"raised","cause":"advice","title":...,"detail":...}`, on the app's error stream, once per key; a built plugin does nothing. The host copies the app's error stream into `app.log`, and `host-hot` (`session/app_problems.rs`, `route_console`) takes lines with that marker into the feed (source `app`, cause `advice`, severity warning) instead of printing them. They are cleared when the app greets the host again, which is a new Node process with an empty dedupe set.

## Is `dev` alive: the status file

- `host-hot` writes `<plugin>/.intellij-svelte/dev/status.json` at start, around each batch and every 10 s, and a copy
  to `~/.intellij-svelte/status/<plugin folder name>.json`: activity (`watching`/`building`), the protocol version the
  built host speaks and the one the IDE runs (`runningProtocol`, which the app waits for), whether the IDE's agent answers, the agent's last answer (`result.txt`) and what waits
  (reason and first line). The console prints the same as `dev: watching, host 44, agent ok, last swap ...` at start and
  after each batch
- `intellij-svelte status [--all] [--json]` reads it; a status older than 40 s prints `STOPPED`, so a dev run that
  is gone is told from one that is quiet
- When the IDE restarts, `host-hot` notices its new start time, swaps the newest host in and raises a `protocol`
  entry in the problem feed naming the blocked step; it recovers once the swap is taken whole

### The chain of `intellij-dev` processes

Only the first `intellij-dev` (the anchor) stays: it owns the pipes of whoever started the run. A rebuilt `intellij-dev`
that is replaced in turn starts the next one with its own input pipe (`Input::Inherited`), writes the next one's pid to
`target/dev-run/chain/<anchor pid>.current` (`crates/intellij-dev/src/chain.rs`) and exits with 75. The anchor sees that
code, waits for the pid named there, and ends once it is gone; the anchor's input ending reaches the latest through the
pipe it inherited, and the anchor dying closes that pipe, so the latest ends too. However often it rebuilds, the run is
two processes. The latest writes its exit code beside its pid and the anchor ends with it (failure when it was killed). Runs started before this change
keep their old chain until `dev` next restarts.
