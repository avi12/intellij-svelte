# Projects without an index, windows with several projects

One plugin build runs in the IDEs of today and in JetBrains Focus, where a project may never get an index and one window
can hold several projects. The code asks "is there an index?" and "which project is this?", never which product it runs in

Status: compiled, unit tested and verified against WebStorm 263. It has **not been run** in a project without an index,
in a window with several projects, or in Focus

## What works without an index

The IDE skips an extension it does not know to work without an index, both while it is indexing and in a project that
never gets one. Every class the host registers says that it does (`DumbAware`), so these ask your app either way:
completion, hover, diagnostics and their fixes, intentions, highlighting, inlay hints, folding, gutter icons and swatches,
banners, formatting, run configurations, tool windows, actions, status bar widgets and version control

These stay away, because the IDE itself switches them off or because they are an index:

| Without an index                                           | Why                                                        |
| ---------------------------------------------------------- | ---------------------------------------------------------- |
| Code vision                                                | the IDE draws none                                         |
| Go to Implementation, Find Usages, Go to Test, hierarchies | the IDE switches the actions off                           |
| Inline, Introduce, Move, Surround With                     | the IDE switches the actions off                           |
| Run Anything                                               | the IDE lists nothing in it                                |
| Framework detection, `queryIndex`, `allIndexKeys`          | they read an index                                         |
| A `grammar` language's names declared in other files       | found through the IDE's word index; the file's own resolve |
| `resolveReferences`                                        | answers with an empty list after 5 seconds                 |

## Reading an index that may not be there

```ts
import { allIndexKeys, hasIndex, IndexUnavailableError, onIndexStateChanged, queryIndex } from "intellij-svelte/ide";

const uses = await queryIndex("headings", "Setup"); // waits up to a minute for an index
const rightNow = await queryIndex("headings", "Setup", { timeoutMs: 0 }); // what there is now
const everyKey = await allIndexKeys("headings", { signal }); // or until you give up
```

- With no index in that time both reject with `IndexUnavailableError`. Nothing was searched, so it does not mean
  "no matches": do the work another way, or say that there is no index
- `timeoutMs: Infinity` waits with no limit, which in a project that never gets an index is forever
- `hasIndex()` says whether there is one now, `onIndexStateChanged(listener)` hears it come and go
- A call that waits holds up no other call of the app
- An aborted call rejects at once; the IDE's side of it goes on until its limit

`examples/env-keeper` reads the project's `.env.example` when there is no index; `examples/language-mini` says so

## Your own extensions: `needsIndex`

`defineExtension` marks the class it writes `DumbAware`, so the IDE also calls it without an index. An extension whose
methods have nothing useful to say there leaves itself out:

```ts
export default defineExtension("com.intellij.testCreator", { isAvailable, createTest }, { needsIndex: true });
```

A method that only does better with an index asks `hasIndex()` instead. A point whose base type always runs without an
index refuses `needsIndex: true` as the build runs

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
