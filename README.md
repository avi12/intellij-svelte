# intellij-svelte

<img src="assets/logo.svg" alt="The intellij-svelte logo" width="96" height="96">

[![npm](https://img.shields.io/npm/v/intellij-svelte?logo=npm)](https://www.npmjs.com/package/intellij-svelte)
[![CI](https://img.shields.io/github/actions/workflow/status/avi12/intellij-svelte/ci.yml?branch=main&logo=github&label=CI)](https://github.com/avi12/intellij-svelte/actions/workflows/ci.yml)
[![license](https://img.shields.io/github/license/avi12/intellij-svelte)](LICENSE)

Svelte 5 UI for IntelliJ Platform plugins: tool windows, actions, settings pages, editor features and background work
written in Svelte and TypeScript, shown as native Swing components, with no Kotlin to write

- **Svelte and TypeScript only**: components, state and logic are yours; a generic host turns them into Swing
- **Live as you type**: `dev` applies every edit to the running IDE, with no plugin reload and no restart
- **The web you know**: CSS, `fetch`, `localStorage`, canvas, WebGPU and more, shaped like the browser's APIs
- **Typed end to end**: a wrong prop, option or extension-point attribute fails the type check
- **Any IDE feature**: language features, run configurations, version controls, themes, any extension point or IDE class

## A plugin in one file

```svelte
<script lang="ts" module>
  import { definePanel } from "intellij-svelte/entrypoints";

  export const entrypoint = definePanel({ title: "Hello" });
</script>

<script lang="ts">
  import { Button, Label, Panel } from "intellij-svelte/components";

  let count = $state(0);
</script>

<Panel>
  <Label>Clicked {count} times</Label>
  <Button onclick={() => count++}>Click me</Button>
</Panel>
```

## Quick start

You need Node 24.5 or newer, [Bun](https://bun.sh) and an IDE of build 262 or newer (WebStorm, IntelliJ IDEA...). No Rust:
the dev servers and Node addons come prebuilt for Windows, macOS and Linux on x64 and arm64, and a built plugin carries
the addons of all six, so it runs for users on any of them. Only another platform, or a clone of this repository, builds
them with [Rust](https://rustup.rs)

```sh
bunx intellij-svelte init my-plugin       # a folder with one tool window, ready to run
cd my-plugin
bun install
bun run dev --ide "C:/Program Files/JetBrains/WebStorm"      # installs into that IDE, updating as you edit
bun run zip --ide "C:/Program Files/JetBrains/WebStorm"    # the zip, in .intellij-svelte/host/build/distributions
```

The IDE folder can also come from `INTELLIJ_SVELTE_IDE_HOME`.

The dev servers of your platform alone are downloaded from the package's GitHub release the first time they are needed,
and checked against the checksums the package carries; `intellij-svelte fetch` downloads them now (for a CI cache or
before going offline). They stay in the package's `bin` folder, or `~/.intellij-svelte/bin` when that is read-only.
Behind a firewall, `INTELLIJ_SVELTE_BINARY_MIRROR` names another base URL that holds the release's files, and
`INTELLIJ_SVELTE_BINARIES_DIR` a folder that already holds them; a proxy is followed with `NODE_USE_ENV_PROXY=1`

`init` writes `package.json`, `tsconfig.json`, `intellij-svelte.config.ts` and a tool window in the folders below. Before
you publish, give the manifest in the config your own `id` (a reversed domain you own, like `com.acme.my-plugin`) and
`vendor`

## Examples

Start with a showcase: a whole plugin that solves one problem, with a README of its own

| Showcase                                        | Problem                                     |
| ----------------------------------------------- | ------------------------------------------- |
| [env-keeper](examples/env-keeper/README.md)     | `.env` drifts from `.env.example`           |
| [script-deck](examples/script-deck/README.md)   | Running `package.json` scripts              |
| [commit-guard](examples/commit-guard/README.md) | Bad commit messages and leftover `debugger` |

The small ones each teach one thing: [hello](examples/hello) (one tool window), [todo](examples/todo) (settings, actions,
i18n, styling), [csv-table](examples/csv-table) (a custom editor), [language-mini](examples/language-mini) (editor
features), [theme-mini](examples/theme-mini) (a theme). All of them are listed in [examples/](examples/README.md)

## Project layout

The folders are those of vscode-svelte and WXT; each is optional

| In the plugin folder | Holds                                                                                           |
| -------------------- | ----------------------------------------------------------------------------------------------- |
| `entrypoints/`       | What the plugin adds to the IDE: a file, or a folder with an `index` file and what only it uses |
| `components/`        | Svelte components shared between entrypoints                                                    |
| `utils/`             | All other shared code                                                                           |
| `assets/`            | Files the sources import (an import is the file's path where the plugin runs) and the icons     |
| `public/`            | Files shipped as they are, which `runtime.getURL` finds                                         |

`@/` imports resolve from the plugin folder, in discovery, `dev` and `build`; the type checker reads it from the
`tsconfig.json` `create` writes (`"paths": { "@/*": ["./*"] }`). A plugin that maps `@/` itself sets `rootAlias: false`

```svelte
<script lang="ts">
  import runIcon from "@/assets/run.svg";
  import Counter from "@/components/Counter.svelte";
</script>
```

## How it works

The plugin's Svelte code runs in a Node process the IDE starts; Svelte draws into a tree with no DOM behind it, and every
change travels as a JSON line to a generic Kotlin host that applies it to real Swing components on the UI thread
Events and IDE calls travel the same link, typed by one protocol map and checked by zod on arrival

## Documentation

| Guide                                                            | Covers                                                                             |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [Entrypoints and components](docs/guide/entrypoints.md)          | tool windows, actions, settings, components, declarative contributions             |
| [Styling with CSS](docs/guide/styling.md)                        | the CSS engine, supported properties, styling the components' parts                |
| [Web APIs and IDE APIs](docs/guide/web-apis.md)                  | `fetch`, storage, canvas, WebGPU, projects, commits, builds, web view pages        |
| [Editor features and languages](docs/guide/editor-features.md)   | completion, hover, diagnostics, parsers, run configurations                        |
| [Reaching the platform](docs/guide/platform-access.md)           | an API for other plugins, extension points, IDE classes, Java and Kotlin libraries |
| [What a project may lack](docs/capabilities-and-projects.md)     | no index, browser or terminal; several projects in one window                      |
| [Testing, the dev server and publishing](docs/guide/workflow.md) | tests, live `dev`, the test IDE, publishing                                        |
| [Contributing](docs/guide/contributing.md)                       | extending and developing this package, releasing                                   |

The full reference is [API.md](API.md), generated from the code's doc comments; coding agents start at
[API.md](API.md#for-coding-agents)

## License

[Apache 2.0](LICENSE)
