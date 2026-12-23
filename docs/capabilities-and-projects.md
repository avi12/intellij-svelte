# What a project may lack, windows with several projects

One plugin build runs in the IDEs of today and in JetBrains Focus, where a project may never get an index and one window
can hold several projects. The code asks "does this project have it now?" and "which project is this?", never which
product it runs in

Status: compiled, unit tested and verified against WebStorm 263. Nothing on this page has been **run in a live IDE**: not
in a project without an index, not in an IDE without a browser or a terminal, not in a window with several projects, and
not in Focus

## Capabilities

A capability is something a project may not have right now, in any IDE. There is one way to ask for it, one error for a
call that lacked it and one limit for a call that waits for it, whichever capability it is

| Capability   | A project lacks it                                                                                                                                          | What still works                                                                                                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"index"`    | while the IDE builds its index, and for good where the IDE builds none                                                                                      | everything that asks your app: see [below](#what-works-without-an-index). `queryIndex`, `allIndexKeys` and `resolveReferences` reject                                                             |
| `"browser"`  | in an IDE that ships without one (Android Studio), or that runs with it off                                                                                 | everything but web pages: a `WebView` shows why and reports `onunavailable` with `missing: "browser"`; `offscreen` and `documentPictureInPicture` reject with a `NotSupportedError` as on the web |
| `"terminal"` | while the Terminal plugin is off, shortly after the project opens, in the New Project wizard, and in a plugin that never imports `intellij-svelte/terminal` | everything but `createTerminal` and `terminals`, which reject                                                                                                                                     |

```ts
import { CapabilityUnavailableError, hasCapability, onCapabilityChanged, queryIndex } from "intellij-svelte/ide";

if (!(await hasCapability("index"))) return searchOpenFiles(text);
const stop = onCapabilityChanged("terminal", isAvailable => showTerminalButton(isAvailable));

try {
  await queryIndex("headings", "Setup");
} catch (error) {
  if (!(error instanceof CapabilityUnavailableError)) throw error;
  console.error(`no ${error.capability}`); // "index"
}
```

- `CapabilityUnavailableError` means the call did not run. Nothing was searched, so it does not mean "no matches": do the
  work another way, or say what is missing
- Any call of `intellij-svelte/ide`, `intellij-svelte/terminal` or `intellij-svelte/bridge` may reject with it: the host
  names what was missing in the failed answer, and the link raises the error in one place
- The browser is there or not for as long as the IDE runs, so `onCapabilityChanged("browser", ...)` never calls back
- The names are `Capability.INDEX`, `Capability.BROWSER` and `Capability.TERMINAL`, or their plain strings

### Calls that wait

`queryIndex`, `allIndexKeys` and `resolveReferences` wait for the index, all three by the same options:

```ts
const uses = await queryIndex("headings", "Setup"); // waits up to a minute
const rightNow = await queryIndex("headings", "Setup", { timeoutMs: 0 }); // what there is now
const imported = await resolveReferences("C:/app/src/main.ts", { signal }); // or until you give up
```

- Inside a provider (a completion, a hover) the limit is `0` when left out: the IDE asks while the user types. A provider
  that lets the error through answers nothing and is not reported as broken
- `timeoutMs: Infinity` waits with no limit, which in a project that never gets an index is forever
- A call that waits holds up no other call of the app, and an aborted one ends in the IDE too

`examples/env-keeper` offers no variables while there is no index; `examples/language-mini` says so in the status bar

### Adding a capability

It takes two rows, and no new message, error class, option or function:

1. a name in `src/protocol/names/capability.ts`, then `bun run gen:wire`, which writes the Kotlin constant
2. a source in the table of `host/.../capabilities/CapabilitySource.kt`: why the project lacks it now (or null), and how
   to hear of a change, left out when it never changes

Host code that takes it calls `project.service<ProjectCapabilities>().require(Capability.X)`, or throws
`CapabilityUnavailableException(capability, message)`; `has` asks without failing, and `within` waits. An exception of
the platform that means the same is one row of the table in `capabilities/Failures.kt`. No other code decides whether
something is there, which `src/pipeline/host/host-questions.test.ts` checks

## What works without an index

The IDE skips an extension it does not know to work without an index, both while it is indexing and in a project that
never gets one. Every class the host registers says that it does (it is a `HostExtension`), so these ask your app either
way: completion, hover, diagnostics and their fixes, intentions, highlighting, inlay hints, folding, gutter icons and
swatches, banners, formatting, run configurations, tool windows, actions, status bar widgets and version control

These stay away, because the IDE itself switches them off or because they are an index:

| Without an index                                           | Why                                                        |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| Code vision                                                | the IDE draws none                                         |
| Go to Implementation, Find Usages, Go to Test, hierarchies | the IDE switches the actions off                           |
| Inline, Introduce, Move, Surround With                     | the IDE switches the actions off                           |
| Run Anything                                               | the IDE lists nothing in it                                |
| Framework detection                                        | the IDE detects from an index                              |
| `queryIndex`, `allIndexKeys`, `resolveReferences`          | they read an index, and reject                             |
| A `grammar` language's names declared in other files       | found through the IDE's word index; the file's own resolve |

A call or type hierarchy that is open when indexing starts stays usable

### Your own extensions: `needs`

The class `defineExtension` writes is a `HostExtension` too, so the IDE also calls it without an index. An extension
whose methods have nothing useful to say there leaves itself out:

```ts
export default defineExtension("com.intellij.testCreator", { isAvailable, createTest }, { needs: ["index"] });
```

A method that only does better with an index asks `hasCapability("index")` instead. A point whose base type always runs
without an index refuses `needs: ["index"]` as the build runs

## Which project a call is about

Each open project runs its own app. Some calls name no project: a page of the IDE's settings, a link into the IDE, an
error report, an extension of the whole IDE. The host picks one the same way for all of them
(`projectOfCall`, `host/.../projects/`):

1. a project the call names
2. the project that owns the editor, file, element or component it is about; of several, the one last worked in
3. the project last worked in
4. the only one open

With several open and nothing to tell them apart there is no answer: a settings page and a link ask you to click in the
project you mean, and an extension gives its default. The first of a list is never taken, because that is a guess

## Waits for the Focus early access build

JetBrains has not settled the names of these, so they are not built:

- the index features as an optional content module of the plugin
- the app's Node process started through the Eel API, where the project is not on this machine
- the technology tag of the plugin

A remote development host finds the project of its frontend by name (`host/src/split`), which two open projects can share
