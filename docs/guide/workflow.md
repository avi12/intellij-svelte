# Testing, the dev server and publishing

From a test to a published plugin

## Testing

`intellij-svelte/testing` runs a plugin against a fake IDE in memory, and asks a provider what the host would

```ts
import assert from "node:assert/strict";
import { test } from "node:test";

import { runProvider } from "intellij-svelte/testing";

import { diagnostics } from "../entrypoints/todo.diagnostics.ts";

test("flags a TODO", async () => {
  const found = await runProvider({ kind: "diagnostics", provider: diagnostics, document: { text: "a TODO" } });
  assert.equal(found[0]?.message, "A todo is left");
});
```

`createFakeIde({ toolWindows, actions, documents })` is the whole IDE: see [API.md](../../API.md#testing)

## Dev server

`intellij-svelte dev` installs the plugin into your own IDE (the one `--ide` picks) and runs it from source on
`svelte-hot`, the Rust dev server: an edited `.svelte` file is swapped in place by Svelte's hot update, and an edit to
any other module runs the entry again, which replaces only the parts of the running plugin that changed, so what is
open stays open. A request the IDE sends while an edit is being applied waits for the new code. `dev`
never restarts your IDE: one that does not show the plugin yet loads it at its next start

- `--sandbox` runs the plugin in the [test IDE](#the-test-ide) instead; `--open <project folder>`, which needs it, picks
  the project it opens
- `--attach <plugins folder>` installs into that folder instead of the one found from the IDE's `product-info.json`
- Your own IDE swaps rebuilt host classes through the hot-swap agent: `dev` keeps one `-agentpath` line for it in the
  IDE's VM options file (the one `<envVarBaseName>_VM_OPTIONS` names, else `<product>64.exe.vmoptions`, `<product>.vmoptions`
  or `<product>64.vmoptions` in its settings folder), replaces an older agent line of its own, leaves every other line,
  and keeps the first version as `.intellij-svelte.bak` beside it. The line lists one exchange folder per plugin
  (`intellij-svelte-hotswap/<plugin name>`, beside the plugins folder), so two plugins in one IDE each hand over and read
  their own swap results, and a second plugin adds its folder without replacing the first. A change takes effect at the IDE's next start
- `--no-hot-fields` leaves the host's classes as built
- The binary is downloaded for your platform from the GitHub release on first need (or `intellij-svelte fetch`), else is built with `cargo build --release`; `INTELLIJ_SVELTE_HOT` names one
  built elsewhere
- Of the config's `vite`, only `resolve.alias` exists: any other option is an error. Imports support `?raw`, `?text` and `?url`
  (a file path); Vite's other import queries, and alias patterns, `base` or an object `query` in `import.meta.glob`,
  are not supported ([PROTOCOL.md](../../tooling/PROTOCOL.md#differences-from-vite))
- The loop that watches and rebuilds is a native program too (`host-hot`, under its supervisor `intellij-dev`; each is
  built the same way when missing, or named by `INTELLIJ_SVELTE_HOST_HOT` and `INTELLIJ_SVELTE_SUPERVISOR`); Node runs
  only briefly, to prepare the host project
- In a linked framework, an edit of the dev crates builds and swaps in `intellij-dev`, `host-hot`, `svelte-hot` and
  `web-hot` while `dev` runs; a rebuilt compiler (`src/dev/native/compiler/`) applies at the next
  compile. The rest of `src/dev/native`, apart from the engine in `engine/`, holds the link to the IDE and applies when `dev` starts again
- Write any finished JavaScript, in every kind of file: [JavaScript support](../javascript-support.md) lists it, with what
  a plugin brings along for an older Node and the few exceptions
- The text of a file is an import: `import query from "./find.sql" with { type: "text" }`; an edit of the file is hot
  swapped like any other
- Open what has to be closed with `using` in the function that uses it. At the top of a component's `<script>` it is an
  error, since the setup ends before the component is drawn: hold it with `const` and close it in
  `$effect(() => () => value[Symbol.dispose]())`
- Vite is used only to build: `build`, `prepare`'s production bundle, and reading the entrypoints' options

### The test IDE

`dev --sandbox` uses one test IDE for all your plugins, apart from your own:

- Its settings, caches and logs are in one folder per IDE version, outside every plugin
  (`%LOCALAPPDATA%\intellij-svelte\test-ide` on Windows, `~/Library/Application Support/intellij-svelte/test-ide` on
  macOS, `$XDG_DATA_HOME` or `~/.local/share` on Linux). A license you apply in it, and what you trust, stays for every
  plugin and every later run. You apply it yourself once: nothing is copied from your own IDE
- Stopping `dev` leaves it running; `dev --sandbox` rejoins it without restarting anything
- While it runs, `dev --sandbox` in another plugin loads that plugin into it, with the same hot swap. It loads once a
  project is open in the test IDE, and only if the IDE can load it without a restart. A plugin you joined this way is
  not loaded after the IDE restarts: run its `dev --sandbox` again

Everything else applies to the running IDE too, without reloading the plugin or restarting it:

| You edit                                                                   | The IDE                                                                   |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| a `.svelte` component                                                      | swaps it in place and keeps the state and widgets (below)                 |
| a script or `.svelte.ts` module a component imports                        | keeps the component and its state, hands it the new exports and redraws   |
| a language or editor provider added, edited or removed                     | swaps it in the running process and asks the editors again                |
| any other module, an entrypoint's code                                     | runs the plugin again over the same link                                  |
| an entrypoint added, removed or with new options, `declarative`, listeners | registers or removes just that contribution (`Applied live in N s: ...`)  |
| the host's settings, an icon                                               | reads them again from disk and repaints                                   |
| a language (`languages`), its grammar or its language server               | defines its classes, registers it, reloads grammars, restarts servers     |
| a new theme                                                                | registers it from its file on disk                                        |
| a theme's colours or editor scheme                                         | paints them on screen                                                     |
| a resource file an extension names (live templates, a keymap, a bundle)    | registers that extension again, reading the file from disk                |
| `declarative.resourceBundle`'s messages                                    | registers again each extension that gives a `key` and names no bundle     |
| the framework's Kotlin host                                                | swaps every class it can; names the ones that wait for a restart, and why |

A field you add, remove or retype in a Kotlin class of the host reaches the objects that already live: a development
run keeps each class's private fields in one, and gives a new field its initial value on its first read. Where that value
cannot be made again (it needs a constructor parameter nothing kept, say) the class waits and the console says why.
`--no-hot-fields` turns this off ([PROTOCOL.md](../../tooling/PROTOCOL.md#fields-of-a-running-class))

An edit of a component's script or markup draws it again, in a tool window, a settings page, an editor tab or an embed,
and the new one carries on where the old one was:

- **State**: every top-level `$state` (and `$state.raw`, and a `$bindable` prop no parent passes), in the edited component
  and everything under it, matched by file, position and declaration name. A value you changed stays; one still as the
  script left it takes the new code's value; a value of another type starts over. `<script module>` state stays too
- **Native widgets**: an element with the same tag in the same place keeps its widget, and with it the typed text, the
  caret, the selection, the focus and the scroll
- **Starts over**: state in a class instance, a `SvelteMap` or `SvelteSet`, a function, a destructured `$state`, an
  overridden `$derived`, a plain `let`, a `<canvas>`, and a renamed component file. `onMount` and effects run again

None of this is in a built plugin

An installed plugin's jar names the host project in a file, since your own IDE was not started by `dev`
dynamic; the host registers every other contribution itself, each with its own disposable, and `dev` tells it what
changed. A changed extension of a point that is not dynamic is registered too, with a note that what reads it may only
see it after the next `dev` run. The console names anything that did not apply, with the fix
An extension point the plugin declares itself is registered, edited and removed live too, before the extensions of it
A resource no extension names (a file template, say) applies live too: the host reads the plugin's resources from the host
project, ahead of the jar. `dev` never reloads the plugin: an edit of the host's build scripts keeps the old code, and the console and an IDE notification say what is pending
The jar also depends optionally on the plugins whose extension points the plugin extends (and on the VCS, JCEF and
test-runner modules), so a dependency added while the IDE runs is linked already; a startup activity added while a project is open runs at once, as it would have at the start
The plugin's name, version, vendor and since-build mean nothing to a running IDE; the build picks them up
Gradle runs on `JAVA_HOME` when it is Java 17 or newer, else on the Java the IDE ships, so no JDK is needed

| Command                       | What it does                                      |
| ----------------------------- | ------------------------------------------------- |
| `intellij-svelte init <name>` | A new plugin in `./<name>`                        |
| `intellij-svelte dev`         | The plugin in your IDE, updating as you edit      |
| `intellij-svelte build`       | The plugin as the IDE loads it, without a zip     |
| `intellij-svelte zip`         | The plugin zip                                    |
| `intellij-svelte check`       | The build, verified against the IDEs it supports  |
| `intellij-svelte prepare`     | Only the generated host project and the bundle    |
| `intellij-svelte metadata`    | The IDE's extension points and types, as a census |
| `intellij-svelte problems`    | What `dev` could not apply, still standing        |
| `intellij-svelte sign`        | The built zip, signed                             |
| `intellij-svelte submit`      | The zip on JetBrains Marketplace                  |

`--root <folder>` picks the plugin folder (the current one by default) and `--ide <IDE folder>` the IDE
`dev --sandbox --open <project folder>` opens that project in a sandbox, for a plugin that works on other projects' files

`dev` installs the plugin from disk, which the IDE cannot trace to a repository, so WebStorm would warn "Cannot update plugins: Unable to identify where ... were installed from". The dev host records the Marketplace as the plugin's update source in the IDE's `pluginUpdateSources.xml` (no update comes: the Marketplace has no such plugin); an IDE that already showed the warning keeps it until its next start

### For coding agents

Every problem `dev` surfaces (a build error, a swap that did not happen, held classes, a crash of the app, a failed hot update, a dev server that did not build) is also appended as one JSON line to `<plugin>/.intellij-svelte/dev/problems.jsonl`, and to `~/.intellij-svelte/dev-problems.jsonl` for every running `dev` of the machine. Read it instead of a screenshot of the IDE's balloon

```sh
intellij-svelte problems            # the problems that stand now, for the plugin in the current folder
intellij-svelte problems --follow   # keep printing new ones
intellij-svelte problems --json     # one JSON line each, for a script
intellij-svelte problems --all --since 2026-01-31T10:00:00Z
```

A line holds `time`, `plugin`, `source` (`framework-build`, `user-build`, `host-swap`, `app`, `protocol`, `svelte-hot`, `web-hot`, `dev-server` or `ide-error`), `severity`, `cause` (`transient` is an error in your sources, `held` waits for an IDE restart, `internal` is the tooling, `advice` is a warning that stops nothing, such as a picture named `.png` that holds a JPEG, with the name to give it), `title`, `detail`, the first `file`, `line`, `column` and `code` the detail names, and `state`. A problem is the same by plugin, source and cause: a later `recovered` line says it went away, so the last line of a key says whether it stands

An error the IDE itself logs (the red error balloon) that involves your plugin's classes, including hot-swapped ones, is in the feed too, as source `ide-error`: `dev` listens to the IDE's log in the sandbox IDE, keeps each exception class at each plugin frame once, and writes the stack with the plugin frame first as `File.kt:line:1`. The detail carries a `Hint:` for known patterns (write-unsafe context, read access off a read action, slow operation on the EDT, a null from a renamed hot-swapped class) and, when the edit is mechanical, a `Fix:` line; `problems --follow` marks those `[fix]`. A write-unsafe context comes from `invokeLater(..., ModalityState.any())` around completion or model edits: use `ModalityState.nonModal()`. `node ~/.claude/scratch-library/ide-error-watch/watch.mjs` tails the machine feed and prints the exact edit

Good news is not in the feed. Each edit `dev` applies prints one line (`applied src/hover/resource-chain.ts: update (3 modules, 12 ms)`, `applied 37 files: restart (entry re-run, 80 ms)`, `applied host: swapped classes (45 ms)`), and the last one is kept as `lastApplied` (`time`, `kind` of `update`, `restart`, `swap` or `descriptor`, `summary`) in `.intellij-svelte/dev/status.json` and `~/.intellij-svelte/status/<plugin>.json`. `intellij-svelte status` shows it, so a coding agent verifies a live edit without a screenshot

### Memory

`dev` keeps one Gradle daemon per IDE (on the IDE's own Java, with Kotlin compiling inside it, capped at 3 GB, giving idle heap back and exiting after 20 minutes idle), the `host-hot` and `svelte-hot` servers (tens of MB), and your plugin's Node process. Node cannot unload a module version once imported, so that process grows a little with every edit of a long session; restart `dev` when it has grown large.

## Publishing

```sh
intellij-svelte zip
intellij-svelte submit --dry-run   # checks everything, says what would happen, sends nothing
intellij-svelte submit              # signs when the signing variables are set, then uploads
intellij-svelte sign                # only <name>-signed.zip, beside the built zip
```

Secrets come from environment variables, under the names of the
[signing guide](https://plugins.jetbrains.com/docs/intellij/plugin-signing.html), which also shows how to make a key

| Variable               | What it holds                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `PUBLISH_TOKEN`        | A token from "My Tokens" of your Marketplace profile; `publish` needs it              |
| `CERTIFICATE_CHAIN`    | The certificate chain, as PEM text or its base64; or `CERTIFICATE_CHAIN_FILE`, a path |
| `PRIVATE_KEY`          | The private key, the same way; or `PRIVATE_KEY_FILE`                                  |
| `PRIVATE_KEY_PASSWORD` | The password of an encrypted key                                                      |

The config says what to publish as; flags win over it. Both commands read the config, the variables and the key files
on every run, so an edit applies to the next one, and none of it touches a running `dev`

```ts
import { defineConfig } from "intellij-svelte/entrypoints";
import { ReleaseChannel } from "intellij-svelte/enums";

export default defineConfig({
  manifest,
  publish: { channel: ReleaseChannel.BETA, hidden: false }
});
```

- `--channel stable|eap|beta|alpha|nightly` (`stable` by default), `--hidden` to hold the update back after approval
- `--zip <file>`: another zip; `publish` uploads it as it is, without signing it
- The zip looked for is `<outDir>/host/build/distributions/<id>-<version>.zip`, so build after raising the version
- The plugin's first version is [uploaded by hand](https://plugins.jetbrains.com/plugin/add); `publish` uploads updates
- Signing runs JetBrains' [marketplace-zip-signer](https://github.com/JetBrains/marketplace-zip-signer), downloaded
  once to `~/.intellij-svelte/tools` and checked against its digest (`--signer <jar>` for your own), on `JAVA_HOME`,
  the IDE's Java or the `java` on the `PATH`. The key's password reaches it as a command-line argument
