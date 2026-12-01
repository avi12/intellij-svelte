# intellij-svelte API reference

The deep reference; the [README](README.md) has the quick start and the overview

- [Documents and decorations](#documents-and-decorations)
- [Web views](#web-views)
- [Inputs](#inputs)
- [Embeds](#embeds)
- [Actions](#actions)
- [Project gate](#project-gate)
- [Settings](#settings)
- [Styling](#styling)
- [Secrets](#secrets)
- [Progress and status bar](#progress-and-status-bar)
- [Workspace](#workspace)
- [Language features](#language-features)
- [Declarative contributions](#declarative-contributions)
- [Languages without code](#languages-without-code)
- [Testing](#testing)
- [Closed sets](#closed-sets-intellij-svelteenums)

## Documents and decorations

From `intellij-svelte/ide`, for any file by its absolute path, open in an
editor or not; lines count from zero, offsets count UTF-16 code units (what a
JavaScript string's indexes are)

```ts
const document = await readDocument(path); // { text, version, languageId } or null
await applyEdits({ path, edits: [{ start: 0, end: 5, text: "Hello" }], version: document?.version });
await scrollTo({ path, line: 41 });
const stop = onDocumentChanged(({ path, version }) => {}); // and onEditorClosed(({ path }) => {})

const marks = await addHighlighters({ path, ranges: [{ startLine: 4, endLine: 6 }] });
await marks.remove();

await addHighlighters({
  path,
  ranges: [{ startLine: 4, endLine: 4 }],
  style: { gutterIcon: "AllIcons.General.Warning", tooltip: "Check", onClick: ({ line }) => {} }
});
```

- `applyEdits` is one step of Undo (named by `commandName`, `"Edit"` when left
  out); every offset is counted in the text before the edits, ranges must not
  overlap, and with a `version` the call rejects when the text has changed
  since that version was read
- A range of `addHighlighters` is `{ startLine, endLine }` (whole lines, both
  included) or `{ start, end }` (offsets); `style` is
  `{ background, gutterColor, layer }`, each colour `#rrggbb`, `#rrggbbaa`, the
  name of a colour of the theme (a `readThemeColors` key such as `accent`, or an
  editor colour key), `light-dark(a, b)` or `color-mix(in srgb, a 12%, b)` (each
  part again any of these), and with no style the ranges look like search
  results. Names, `light-dark` and `color-mix` are worked out by the host at
  every paint, so a highlighter follows the theme when the user switches it, with
  no call to `readThemeColors` (a hex read earlier goes stale); prefer
  `background: "color-mix(in srgb, accent 12%, background)"`
- `style` also takes `lineStatus` (`LineStatus.ADDED`, `MODIFIED` or `DELETED`: a stripe in the colour of the editor's
  own change markers; `gutterColor` wins when both are given), and `gutterIcon` with a `tooltip`: an icon of the IDE
  (`"AllIcons.General.Warning"`) or an `.svg` or `.png` file of `public/`, drawn beside each range; `onClick({ line })`
  runs when it is pressed
- Highlighters, embeds and listeners that are still there when the plugin
  stops are removed, so a re-run under `dev` starts clean

## Web views

`WebView` from `intellij-svelte/components` shows a web page in the IDE's own
browser (JCEF); the build sees that the plugin uses it and declares the
dependency on the IDE's browser in `plugin.xml`, so there is nothing to add

```svelte
<script lang="ts">
  import { WebView } from "intellij-svelte/components";

  let view: WebView;
</script>

<WebView bind:this={view} src="C:/project/page" onmessage={({ data }) => view.postMessage({ echo: data })} />
```

- `src` is an absolute path to an HTML file, a folder that holds `index.html`,
  or an `http(s)` URL; `html` is the page itself
- A local page is served from memory, and only from `assetsRoot` (the folder
  of the page when left out): a link that leaves that folder gets a 403
- The page talks like a VS Code webview, so one written for VS Code runs as it
  is: `acquireVsCodeApi()` returns `{ postMessage, getState, setState }`, and
  what the plugin posts arrives as a `message` event on `window`; everything
  that travels is JSON (`postMessage` accepts your own interfaces, and drops
  `undefined` properties as JSON does)
- The IDE's look is on `<html>`, and follows the theme: `data-theme` (`dark`
  or `light`) and the variables `--ide-background`, `--ide-foreground`,
  `--ide-accent`, `--ide-selection`, `--ide-border`, `--ide-font-family` and
  `--ide-font-size`, with the same values under `--vscode-editor-background`,
  `--vscode-editor-foreground`, `--vscode-font-family`, `--vscode-font-size`
  and `--vscode-focusBorder`; the rest of the `--vscode-*` set a VS Code page reads (`foreground`,
  `descriptionForeground`, `widget-border`, `textLink-foreground`, `list-*`, `button-*`, `input-*`, `menu-*`,
  `errorForeground`, `editor-font-*`, `charts-*`, ...) is derived from the same colours in the host, and `<body>` has
  `vscode-dark` or `vscode-light`, so a page needs no theme CSS of its own
- Static files: put them in `<project>/public/`; the build copies the folder next to the bundle, and
  `publicPath("page/index.html")` from `intellij-svelte/ide` is the absolute path of a file in it at run time (the
  folder itself under `dev`), which `<WebView src={publicPath("page/index.html")} />` takes as it is
- Imported files: `import runIcon from "@/assets/run.svg"` is the absolute path of that file where the plugin runs;
  `?raw` and Vite's other import queries keep their meaning
- Bundler: `@/` is the project folder (`rootAlias: false` turns that off), the project's `tsconfig` `paths` are
  honoured, and `defineConfig({ vite: { resolve: { alias: { lib: "src/lib" } } } })` adds aliases (a relative target is
  read from the project folder) for the build and for `dev`
- Height: a web view is `height` pixels tall (240 when left out) unless its
  parent stretches it; with `isAutoHeight` it is as tall as its page, which
  the injected script reports on every change, and a page can report a height
  of its own with `window.intellijSvelte.reportHeight(pixels)`
- Microphone: `allow="microphone"` lets a local page call `getUserMedia({ audio: true })`; it is refused without it,
  for the camera, and for a remote `http(s)` page (a `localhost` server, such as a
  page's development server, is allowed)

## Inputs

- A `TextArea` wraps its lines to its width and takes a `placeholder`. With `onsubmit`, Enter submits and
  Shift+Enter is the new line; without it Enter is the new line
- `TextField` and `TextArea` take the keyboard with `focus()`: `bind:this={area}`, then `area.focus()`
- `<ComboBox isSearchable>` jumps to the item matching what is typed
- `<TextField suggestions={items}>` completes what is typed from a list under the field; a choice is its `onsubmit`; the list takes the field's
  `color`, `background-color` and `::selection` colors from CSS

## Embeds

`mountEmbed` from `intellij-svelte/ide` shows a component inside an editor, as
a block under a line: as wide as the editor, as tall as its content (a
`WebView` in it takes `isAutoHeight`)

```ts
const embed = await mountEmbed({ component: Note, props: { text: "Start here" }, path, afterLine: 6 });
embed.update({ text: "Next step" }); // props change in place: what reads them redraws, nothing is mounted again
await embed.dispose();
```

The file must be open in an editor (`openFile` first); the embed goes with
that editor, with `dispose()`, and when the plugin stops

## Actions

An action needs only `text` and `run`; `run` is given where the user was

```ts
// entrypoints/copy-path.action.ts
export const action = defineAction({
  text: "Copy Path",
  group: "todo", // a built-in ActionGroup, or one of the config's actionGroups; the Tools menu when left out
  shortcut: ["control alt C", "alt shift C"], // one string, or several
  icon: "AllIcons.Actions.Copy", // or an .svg / .png file, relative to the project
  run: ({ path, selectedPaths, selectionStart, selectionEnd, place }) => navigator.clipboard.writeText(path ?? "")
});
```

A part the place does not have is `null` (`selectedPaths` is empty)
`isToggle: true` gives the action a check mark; `run` then gets the state the click asked for as `isSelected`

Groups of the plugin's own are declared in the config; registering the config makes `group` a checked type, so a
group that does not exist fails the type check as well as the build

```ts
// intellij-svelte.config.ts
export const config = defineConfig({
  manifest,
  actionGroups: [{ id: "todo", text: "Todo" }] // parent: the Tools menu, isPopup: true, anchor: GroupAnchor.LAST unless said
});

declare module "intellij-svelte/entrypoints" {
  interface Register {
    config: typeof config;
  }
}
```

A group of the IDE that `ActionGroup` does not list goes under `externalActionGroups`; the host then checks it
exists in the IDE it runs in and names a missing one in the log

From `intellij-svelte/ide`:

| Call                                                                   | What it does                                                        |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `setActionState({ actionId, isEnabled, isVisible, isSelected, text })` | Changes how one of the plugin's actions looks; parts left out stay  |
| `actionId("copy-path")`                                                | The id of `copy-path.action.ts`, so the plugin's id is written once |
| `runAction("EditorCopy")`                                              | Runs any action of the IDE by id, in whatever has the focus         |

An action may sit in several places and show only where it fits; the host decides while the menu is drawn, with no
round trip to the plugin

```ts
export const action = defineAction({
  text: "Convert File",
  group: ["EditorPopupMenu", "CodeMenu"], // one group or a list
  enabledWhen: { hasEditor: true, filePatterns: ["*.svelte"] } // every part given must hold; otherwise it is hidden
});
```

`enabledWhen` parts: `hasEditor`, `hasSelection` (text selected in the editor), `hasSelectedFiles` (a file is chosen, in a
tree or as the editor's own file), `filePatterns` (globs on the name of the file the action runs on)

The IDE draws an action from what `setActionState` last said, kept in the host, so a menu never waits for the plugin

## Project gate

`activeWhen` in the config says in which projects the plugin is active; the host checks it once, keeps the answer until
a `package.json` (or a named file) changes, and hides the plugin's actions and tool windows and skips its providers
where it does not hold, so a file of another project never reaches Node

```ts
export const config = defineConfig({
  manifest,
  activeWhen: { dependsOn: "winui-svelte", fileExists: ["svelte.config.js", "svelte.config.ts"] }
});
```

`dependsOn` names packages in any `package.json` of the project's content roots (dependencies, dev, peer or optional);
`fileExists` paths relative to a root; each lists alternatives (any one holds) and every part given must hold
`isProjectActive()` from `intellij-svelte/ide` answers the same for the plugin's own code

## Settings

`<name>.settings.svelte` is a page of the Settings dialog, under Tools unless `parent` (a `SettingsParent`) says
otherwise; `isProjectLevel: true` marks it as the open project's
The component mounts when the page is shown and unmounts when the dialog closes
It saves as the user changes things, so there is no Apply step; `defineSettings` from `intellij-svelte/settings`
is the typed object to save through, kept in `localStorage` (or `projectStorage` with `scope: StorageScope.PROJECT`)
and checked by a zod schema whose defaults fill in what is missing

```ts
// entrypoints/shared/settings.ts: define once, import in the page, in actions, anywhere
export const settings = defineSettings({ schema: z.object({ isShowingDone: z.boolean().default(true) }) });

settings.get().isShowingDone;
settings.set({ isShowingDone: false });
const stop = settings.subscribe(({ isShowingDone }) => {}); // now, and after every set
```

A change another open project makes to an application-level object reaches `subscribe` too (as the web's `storage`
event does between tabs)

It is a Svelte store too: `<CheckBox bind:isSelected={$settings.isShowingDone}>`
A page of the IDE's settings (not project-level) is shown by the plugin of the project whose window has the focus
While the Settings dialog is open, calls that need the IDE's main window (`openFile`, `alert`) wait for it to close

## Styling

Every component, a settings page's rows and groups included, is laid out and painted by CSS: see "Styling with CSS" in
the [README](README.md) for the supported selectors, `@media` features and properties

- `class`, `id` and `style` are the only styling props of a component, which also takes `class` as an array or object
- A `<style>` block (scoped to its component with a `svelte-<hash>` class the build adds to the component's instances)
  and an imported `.css` file (global) register the same kind of stylesheet (named by its file in every warning);
  `intellijDiagnostics()` from `intellij-svelte/preprocess` keeps the editor from calling a selector unused
- The host reads each element's resolved style from the `style` attribute (`WireKey` in `src/css/values/properties.ts`), and
  reports the size of each root as a `resize` event, so `@media (width)` has something to compare with
- To add a property: one entry in `PROPERTIES` (what it accepts, which keys it writes, its `translate`), the host's
  `ui/style/StyleKey.kt` and `Style.kt` when it is a new key, and `bun run test`, which keeps the README table in step

## Secrets

`secrets` from `intellij-svelte/ide` keeps tokens and passwords in the IDE's password store (the system keychain or
KeePass), under the plugin's id, never in a settings file or a log

```ts
await secrets.set("apiToken", token);
const token = await secrets.get("apiToken"); // null when there is none
await secrets.delete("apiToken");
```

## PADE

`findPadeSession` from `intellij-svelte/ide` finds the agent session of [PADE](https://github.com/avi12/pade) that offers
the open project, when PADE opened the project in this IDE and still runs. `send` types the text into that agent's
terminal and submits it, as if the user had typed it

```ts
const session = await findPadeSession(); // undefined when PADE offers no session for the project
const result = await session?.send("Explain the selected function");
if (result?.status === PadeSendStatus.FAILED) showHint(result.message);
```

- A live session is enough on its own: an IDE that was already running when PADE opened the project never sees PADE's
  environment, so nothing else is asked of it
- Look the session up again before each send: PADE follows the user to the session they switch to, and stops offering
  one they close (`send` then answers `sessionGone`)
- The text is cleaned first (line endings as `\n`, no control character but newline and tab) and may be 64 KiB at most;
  the bridge's token never leaves the module

## Icons

`<Icon name="AllIcons.Actions.Copy" />` and the `icon` prop of `Button`, `Label`, `Link` and `Tab` take the name of an
icon of the IDE, written as code writes it; `iconSrc` takes an `.svg`, `.png` or `.gif` by absolute path
(`publicPath("icons/run.svg")`, or an import from `assets/`), and the IDE picks its `_dark` sibling in a dark theme. `name` and `icon` are a union
generated from the icons the IDE declares (`bun run gen:icons --ide <IDE folder>`, `--check` in the gates), so a
mistyped name fails the type check, and at run time warns with the names it is close to

```ts
const image = await readIcon({ name: "AllIcons.Actions.Copy", size: 16 }); // { png } or null
const picture = await readImage({ source: { svg }, height: 16 }); // { image, width, height } fitted into the box
return [{ offset, image, width: 16, height: 16 }]; // an inlay, or a completion item's image
```

`readIcon` draws any icon in the IDE's theme; `readImage` fits an SVG, PNG, GIF or JPEG (not WebP) into a box for a
place that takes only `{ svg }` or `{ png }`. `ICON_NAMES` from `intellij-svelte/ide` lists the names at run time;
`examples/icon-preview` shows the icon or image a string names, in any file

## Progress and status bar

`withProgress({ title, location?, isCancellable?, signal?, notify? }, task)` from `intellij-svelte/ide` shows a platform
progress while `task` runs and returns its result; an error it throws propagates. `location` is `"statusBar"` (a
background task, the default) or `"modal"` (blocks the IDE); `notify` shows a balloon when the work succeeds. Cancel
aborts `progress.signal`; `<ProgressBar value isIndeterminate>` and `<Spinner>` are the matching components

```ts
await withProgress({ title: "Indexing", isCancellable: true }, async progress => {
  for (const [i, file] of files.entries()) {
    progress.signal.throwIfAborted();
    progress.report({ value: i / files.length, message: file }); // value is 0 to 1; leave it out for unknown length
  }
});
```

`<name>.statusbar.ts` (or `.svelte`, whose component opens in a popup on click) is a status bar widget:
`defineStatusBarWidget({ displayName?, anchor?, position?, text?, tooltip?, icon?, onClick? })` returns a widget whose
`update({ text, tooltip, icon, isVisible })` redraws the status bar at once (a part left out keeps its value, `null`
clears it); `anchor` (`"readOnly" | "position" | "encoding" | "lineSeparator"`) and `position` (`"before" | "after"`)
place it next to a built-in widget. `setStatusBarMessage(text)` sets the status bar's message slot and
`showHint(text)` shows a hint over the editor's caret; `examples/todo` has a cancellable progress, `examples/extensions-mini` a clock widget

## Workspace

From `intellij-svelte/ide`:

| Call                         | What it does                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `onFilesChanged(listener)`   | Hears `{ paths }` of the project's files that changed, gathered over a moment; returns the stop |
| `listFonts()`                | The font families installed on the machine                                                      |
| `readThemeColors()`          | The colours of the IDE now, as `#rrggbb` (`#rrggbbaa` when not opaque), under the keys below    |
| `resolveReferences(path)`    | The files a file refers to, as the IDE resolves them; empty when indexing takes too long        |
| `sendKeys("control C", ...)` | Types keystrokes; it injects input at the level of the operating system (`java.awt.Robot`)      |
| `openInBrowser(url)`         | Opens an `http` or `https` page in the user's browser                                           |

`readThemeColors` always answers with every `ThemeColorKey`: `background`, `foreground`, `selection`, `caret`,
`lineNumber` and `gutterBackground` from the editor's colour scheme, and `accent`, `border`, `error`, `warning`,
`info` and `link` from the UI theme. `isDark` (what `prefers-color-scheme`, `data-theme` and `light-dark()` follow)
comes from the UI theme; the host tells the app (`themeChanged`) and re-reads, after the UI theme and the editor scheme
settled, whenever either changes. `readThemeColors` is not cached: call it again on `matchMedia("(prefers-color-scheme: dark)")`'s
`change`, or use theme-aware colours for highlighters
| `showToolWindow(id)` | Shows and focuses a tool window of the plugin (its `title`, or its file's name) |
| `onStop(callback)` | Runs a function when the plugin stops (a process or timer it started); returns what lets go of it |

`meta` (or `win`, `cmd`) in `sendKeys` is the Windows key on Windows

`sendKeys` reaches whatever has the keyboard focus, another application included when the IDE is not in front

## Language features

Five more entrypoints give an editor what a language plugin gives it, from text alone
Each is a **provider**: it names the files it covers and answers for one of them at a time

| File                    | What it is                                                         | `run` returns                      |
| ----------------------- | ------------------------------------------------------------------ | ---------------------------------- |
| `<name>.diagnostics.ts` | Problems underlined in the editor, with fixes; one inspection each | `[{ start, end, message, fixes }]` |
| `<name>.inlays.ts`      | Small pictures inside a line (a colour swatch, an icon preview)    | `[{ offset, image }]`              |
| `<name>.completion.ts`  | Suggestions at the caret                                           | `[{ label }]`                      |
| `<name>.hover.ts`       | Documentation for the text under the pointer, or at the caret      | `{ start, end, html }` or `null`   |
| `<name>.references.ts`  | Links to files or places in files: Ctrl+click and find usages      | `[{ start, end, target }]`         |

```ts
// entrypoints/todo.diagnostics.ts
import { defineDiagnostics } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

export const diagnostics = defineDiagnostics({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /TODO/ }).map(({ start, end }) => ({
      start,
      end,
      message: "A todo is left",
      fixes: [{ title: "Mark as done", edits: [{ start, end, text: "DONE" }] }]
    }))
});
```

- Only `filePatterns` and `run` are required
  `filePatterns` are globs on the file's name (`*.svelte`, `*.{ts,js}`, `README.*`), whatever its language; the IDE
  asks only about files one of them matches, and starts the app when the first such file needs an answer
- `run` gets `{ path, languageId, text, version }` (completion and hover also get `offset`) and may be async
  Offsets count UTF-16 code units, like a string's indexes; `intellij-svelte/language` has `matchRanges`,
  `positionAt`, `offsetAt` and `wordAt` so a provider never counts them by hand
- The IDE never waits for a provider on the UI thread: answers are kept per document version, an answer for text
  that has changed since is dropped, and completion waits `timeoutMs` (150 by default) before it shows without it
- A provider that throws, takes over ten seconds or returns the wrong shape is reported once in the IDE's log and
  answers nothing; under `intellij-svelte dev` an edited provider answers the next question, with no restart
- An image is `{ svg: "<svg ...>" }` or `{ png: "<base64>" }`, drawn sharp at any display scale

Several providers of one kind may cover the same file; the host merges them, in the order of their file names:

| Kind        | Rule                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------- |
| Diagnostics | Every provider's problems are shown (each provider is an inspection of its own)           |
| Inlays      | Every provider's pictures are shown                                                       |
| Completion  | The rows of all providers in one list; a row two of them offer (same label and edit) once |
| Hover       | The sections of all providers join into one popup, in provider order, divided by a rule   |
| References  | Every provider's links are known                                                          |

`refreshProviders(kind?)` from `intellij-svelte/ide` makes the IDE forget what it kept and ask again for the open files:
call it when something a provider reads changed that the text does not show (a picture that arrived, a setting)
A diagnostic fix with `scope: FixScope.FILE` is offered as an intention anywhere in the file (once, however many problems
list it) and applied in one step; for one with no problem to show, return an `information` problem, which draws nothing

What each kind adds:

- **Diagnostics**: `shortName`, `displayName`, `description`, `level` (a `DiagnosticSeverity`: `ERROR`,
  `WARNING`, `WEAK_WARNING`, `INFORMATION`) and `isEnabledByDefault` describe the inspection in Settings > Editor > Inspections; by default it
  is named after the file and is a warning
  A problem with its own `severity` keeps it; one without follows the level the user set
  Code > Inspect Code runs the provider over the whole scope
  A fix is one undo step, and does nothing if the text changed after the problem was found
- **Inlays**: `width` and `height` are logical pixels (16 by default, never taller than the line), `tooltip` shows
  on the pointer, `onClickOpen: { path, line }` opens a file on a click
- **Completion**: an item with only a `label` replaces the word that ends at the caret; `insertText`,
  `replaceStart` and `replaceEnd` say otherwise
  `detail` is the grey text, `image` the icon, `fontFamily` an icon that is a sample of that font, `documentation`
  HTML for the popup beside the list
- **Completion**: `triggerCharacters` (`["\"", ":"]`) opens the list as those are typed; a list with many rows can share
  pictures: `run` returns `{ items, images: { id: { svg } } }` and a row names `imageId`, and equal inline `image`s are
  sent once whatever the number of rows
- **Hover**: the HTML may hold `<img>` with a `data:` or a `file:` source
- **References**: a `target` is `{ path }` for a file or `{ path, start, end }` for a place in one

References are text ranges, not the IDE's own symbols, so compared with a real language plugin:

- Ctrl+click and Go to Declaration work on any text of a covered file
- Find usages of the target lists the links from every covered file in the search scope, by asking the provider
  about each of those files once per version: the first search of a large project takes a while
- Renaming the target (Shift+F6 on it, or on a link) rewrites a link that says `canRename: true`, whose range must
  then be exactly the name; other links, moving the target and Safe Delete leave the text alone, since only the
  provider knows how a link is spelled
- `isCssUsage: true` on the provider counts a link to a CSS class or id as a use of it, so WebStorm does not report
  the rule as unused; the plugin then depends on the IDE's CSS plugin
- A link is offered as a reference of the element it lies in only where that language's elements take contributed
  references (string literals, plain text, XML attribute values); navigation and find usages do not depend on that
- Highlighting of unresolved links is the provider's to do, with a diagnostics provider

`examples/language-mini` has one provider of each kind over `*.md` files

## Cosmetics

A table from a glob on the file name (`*`, `?`, `{a,b}`; no folders) to what the IDE shows; the first match wins. The
build writes the table for the host, so nothing runs in Node while the IDE paints, and a plugin whose `activeWhen`
does not hold in a project changes nothing there

```ts
// toy.icons.ts
export const icons = defineFileIcons({ "*.toy": "icons/toy.svg", "Dockerfile*": "AllIcons.FileTypes.Text" });
// tests.tabs.ts
export const tabs = defineEditorTabs({ "*.test.*": "#2e7d32", "*.gen.*": { color: "#8d6e63", tooltip: "Generated" } });
// tests.badges.ts
export const badges = defineProjectBadges({ "*.test.*": "test", generated: { text: "gen", color: "#8d6e63" } });
```

- **Icons** (`FileIconProvider`): an `AllIcons.` name or an `.svg` or `.png` file of the project, copied into the
  plugin; a `name_dark.svg` beside the file is used in dark themes. Tool window and action `icon` take the same values
- **Tabs** (`EditorTabColorProvider`, `EditorTabTitleProvider`): a colour alone (`#rrggbb` or `#rrggbbaa`) is the
  background of the tab, which the project view uses for the file too; `tooltip` replaces the tab's tooltip
- A tab or badge colour may be `light-dark(#light, #dark)`, which follows the IDE's theme
- **Badges** (`ProjectViewNodeDecorator`): a text after the name, optionally coloured; folders match as well
- Gutter icons and the colours of line markers are options of `addHighlighters` (above)
- A `Notification` takes `icon` (an `AllIcons.` name or an `.svg` or `.png` file of `public/`), `actions` and
  `requireInteraction: true`, which puts it in a sticky balloon group the plugin declares; import `Notification` from
  `intellij-svelte/web-apis` to have `actions` typed (the global one is the browser's type)

Not covered, because the platform keeps it out of reach of a data table: a title of the tab computed from the file
(`getEditorTabTitle`), icons chosen by file type or content

`examples/cosmetics` uses each

## Testing

`intellij-svelte/testing` needs no test runner

```ts
const ide = await createFakeIde({
  toolWindows: { Todo },
  actions: { "com.acme.todo.add": run },
  documents: { "/a.md": "hi" }
});
await ide.openSurface("Todo"); // as the host does when the tool window opens
await ide.performAction("com.acme.todo.add", { path: "/a.md" });
ide.answer(MessageType.LIST_FONTS, () => ["Fira Code"]); // answers a call the plugin makes
await ide.stop();
```

| Member                                           | What it is                                                                                   |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `commits`, `ops`, `messages`, `sent(type)`       | What the plugin drew and sent, in order                                                      |
| `files`                                          | The documents the IDE holds; `readDocument` and `applyEdits` (with the version guard) work   |
| `openSurface`, `closeSurface`, `fireEvent`       | The host's side of tool windows and component events                                         |
| `performAction`, `changeDocument`, `closeEditor` | An action run, a file typed in, an editor closed                                             |
| `host`                                           | The IDE's end of the link, for anything else: `host.sendMessage(...)`, `host.onMessage(...)` |

`runProvider({ kind, provider, document })` asks one provider over the real message and schema; `document` is `{ text }`
and optionally `path`, `languageId`, `version` and `offset` (the end of the text by default)

## Themes

`<name>.theme.ts` writes a theme in TypeScript; the build writes the `.theme.json`, the editor colour scheme `.xml` and the `plugin.xml` lines (`themeProvider`, `bundledColorScheme`)

```ts
export const theme = defineTheme({
  name: "Dusk", // no isDark: makes "Dusk Light" and "Dusk Dark"
  colors: { accent: "light-dark(#3574f0, #548af7)" },
  ui: { "Button.default.startBackground": "accent", "ProgressBar.progressColor": "accent" },
  editorScheme: { attributes: { DEFAULT_KEYWORD: { foreground: "accent", fontStyle: FontStyle.BOLD } } }
});
```

| Option                 | What it is                                                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                 | Required. What the IDE shows                                                                                                                                                                                                                   |
| `id`                   | The id the IDE remembers the choice by, or `{ light, dark }`; set it before renaming a published theme's file                                                                                                                                  |
| `isDark`               | `true` or `false` makes one theme; left out, a light and a dark theme, each taking its side of every `light-dark(#light, #dark)`                                                                                                               |
| `parent`               | A `ThemeParent` (`ThemeParent.DARCULA`, `ThemeParent.ISLANDS_DARK`...), or `{ light, dark }`. With an Islands parent, `Island.borderColor` follows `ToolWindow.background`                                                                     |
| `colors`               | Named colours (`#rrggbb`, `#rrggbbaa` or a `light-dark` pair) that `ui` and `editorScheme` use by name                                                                                                                                         |
| `ui`                   | The IDE's components: every key the IDE documents (buttons, progress bars, tool windows...), with its description as the hint; `"*"` sets all components                                                                                       |
| `editorScheme`         | `{ colors, attributes }`: the editor's named colours and text attributes (`foreground`, `background`, `fontStyle`, one `effects`, `errorStripe`, `inheritsFrom`) . Or an `.icls`/`.xml` file exported from the IDE, alone or `{ light, dark }` |
| `background`           | `{ image, opacity? }`: a picture of the project behind the editor and tool windows; `opacity` is 1 to 100 (15 when left out)                                                                                                                   |
| `emptyFrameBackground` | The same, for the frame with no file open                                                                                                                                                                                                      |
| `bevel`                | `{ size, width?, buttonPadding?, inputPadding? }`: buttons and inputs with the top-left and bottom-right corners cut, as CSS `corner-shape: bevel`, outlined in the theme's border colours                                                     |
| `undocumented`         | `{ ui?, editorColors?, editorAttributes? }`: keys the IDE reads but no file of it lists (Swing's own such as `Button.foreground`, or built at run time such as `Popup.Border.color`); not checked, so a typo there fails silently              |
| `iconColors`           | The IDE's icons recoloured, by palette name or default colour: `{ \"Actions.Red\": \"accent\" }`                                                                                                                                               |
| `icons`                | Icons replaced, by path: `{ \"/actions/compile.svg\": \"icons/factory.svg\" }`, the new one an `.svg` of the project                                                                                                                           |

The keys come from the IDE the plugin builds for (`IntelliJPlatform.themeMetadata.json` and the bundled themes, `DefaultColorSchemesManager.xml`), cached per build in `~/.intellij-svelte/themes`; `bun run gen:theme --ide <IDE folder>` regenerates the typings. A wrong key or colour fails `tsrs` and the build, naming the file and the key

Under `dev` an edit of a theme applies live: the IDE reloads the plugin and, if one of its themes was on screen, shows the new version of it. Choose the theme once in the sandbox's settings

### A theme in CSS

`<name>.theme.svelte` writes the look as CSS in `<style lang="postcss">` (that `lang` keeps `svelte-check` from calling the IDE's keys unknown); the module script holds `defineTheme` with the name and the other options

```svelte
<script lang="ts" module>
  export const theme = defineTheme({ name: "Dusk" });
</script>

<style lang="postcss">
  :root { --accent: light-dark(#3574f0, #548af7); background-image: url("images/hills.png"); opacity: 0.15; }
  ToolWindow { background: var(--accent); }
  ::editor(DEFAULT_KEYWORD) { color: var(--accent); font-weight: bold; }
</style>
```

| Selector         | What it styles                                                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `:root`          | `--name` is a palette colour; `background-image` and `opacity` the picture behind the windows                                            |
| `Button.default` | A component: each property is added to the selector, as in `Button.default.startBackground`                                              |
| `*`              | Every component                                                                                                                          |
| `::editor`       | The editor's named colours                                                                                                               |
| `::editor(KEY)`  | A text attribute: `color`, `background-color`, `font-weight`, `font-style`, `text-decoration`, `outline`, `--error-stripe`, `--inherits` |
| `::empty-frame`  | `background-image` and `opacity` of the frame with no file open                                                                          |

Any `ui` value may be `{ light, dark }`, a palette colour may be given for one side only (`{ dark: "#00e5ff" }`), and an editor colour may be `"none"`: the key stays with no colour, so the scheme stops inheriting it (selected code keeps its syntax colours)

JetBrains recommends that a theme plugin holds themes only. See [theme structure](https://plugins.jetbrains.com/docs/intellij/theme-structure.html), [customizing](https://plugins.jetbrains.com/docs/intellij/themes-customize.html) and [Islands](https://plugins.jetbrains.com/docs/intellij/supporting-islands-theme.html)

## Declarative contributions

What a plugin says with no code goes in the config, typed from the IDE's own metadata: the editor lists the
extension points, their attributes and the values an attribute takes, and the build checks them

```ts
export const config = defineConfig({
  manifest: { ... },
  resources: ["themes", { from: "keys/Mine.xml", to: "keymaps/Mine.xml" }],
  declarative: {
    extensions: {
      "com.intellij.themeProvider": [{ id: "com.example.dusk", path: "/themes/dusk.theme.json" }],
      "com.intellij.bundledKeymap": [{ file: "Mine.xml" }]
    }
  }
});
```

| Key                                                                                                              | What it writes                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resources`                                                                                                      | Files and folders of the project, copied into the plugin's resources (`to` left out: the same path)                                                                                |
| `declarative.extensions`                                                                                         | Extensions of the 58 extension points that need no class: themes, colour schemes, keymaps, live and file templates, registry keys, notification groups, web-types...               |
| `declarative.depends`                                                                                            | A plugin id (`"com.intellij.modules.json"`) or `{ plugin, isOptional?, extensions?, configFile? }`; the `extensions` of an optional dependency go to a descriptor the build writes |
| `declarative.applicationListeners`, `projectListeners`                                                           | `<listener topic class>`                                                                                                                                                           |
| `declarative.extensionPoints`                                                                                    | Extension points of the plugin's own                                                                                                                                               |
| `declarative.resourceBundle`, `changeNotes`, `url`, `incompatibleWith`, `productDescriptor`, `isRestartRequired` | The element or root attribute of that name                                                                                                                                         |

Actions, groups and shortcuts stay with the `action` entrypoints
The types come from `src/manifest/generated`, written by `bun run gen:manifest --ide <IDE folder>` from the metadata
model of that IDE (`intellij-svelte metadata --ide <IDE folder>` prints its census); a plugin's build never runs either

## Languages without code

A language is data in the config; `{ id, fileExtensions }` alone is a whole one

```ts
languages: [
  {
    id: "Toy",
    fileExtensions: ["toy"],
    lineComment: "#",
    textMateGrammar: "syntaxes/toy.tmLanguage.json",
    lsp: { command: "toy-language-server", args: ["--stdio"] }
  }
];
```

| Key                                 | Default                           | What it gives                                                                                                               |
| ----------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `id`, `fileExtensions`, `fileNames` |                                   | The language and its file type                                                                                              |
| `displayName`, `icon`               | the id, no icon                   | The name and the SVG the IDE shows                                                                                          |
| `lineComment`, `blockComment`       | none                              | Comment with Ctrl+/, and comments highlighted                                                                               |
| `bracePairs`, `quotePairs`          | `()` `[]` `{}`, `"` `'`           | Brace matching, pairs closed as they are typed                                                                              |
| `textMateGrammar`                   | made from the comments and quotes | Highlighting from a `.tmLanguage.json`, a `.tmLanguage` or a bundle folder                                                  |
| `lsp`                               | none                              | A language server: `command` (installed) or `nodeModule` (a script the plugin ships, run with Node), `args`, `filePatterns` |

The build generates the classes that only carry data and ships the grammar as a TextMate bundle, which the IDE's
TextMate plugin reads for highlighting, comments and brackets
A language server runs in the IDEs that have the LSP API (the commercial ones); elsewhere the plugin loads without it
`examples/language-data` is a language, a theme, a live template and a keymap with no code

## Extension shims

`<name>.extension.ts` implements any extension point of the IDE in TypeScript. `export const extension` is one
`defineExtension(...)` or an array of them (ids: the file's name, `<name>-1`, `<name>-2`, or `options.id`)

```ts
import { defineExtension } from "intellij-svelte/entrypoints";

export const extension = defineExtension("com.intellij.checkinHandlerFactory", {
  beforeCheckin: ({ commitMessage }) => (/\bwip\b/iu.test(commitMessage) ? "The commit says WIP" : null)
});
```

```ts
function defineExtension<Name extends PointName>(
  point: Name, // every point an extension can be written for, completed from the IDE's metadata
  implementation: ExtensionImplementation<Name>, // the base type's methods: abstract ones required
  options?: { id?: string; attributes?: Attributes<Name>; waits?: { [method]?: WaitOverride } }
): ExtensionDefinition<Name>;

type WaitOverride = { wait?: "wait-cancellable" | "wait-edt-bounded" | "cached"; timeoutMs?: number };
```

- A method is `(...args) => result | Promise<result>`; a method with no parameters may be the value itself
  (`getId: "my.widget"`), which the build writes into the class, so the platform gets it at once
- Arguments and answers cross by value when they are strings, numbers, booleans, enums (`{ $enum, class }` in, a name
  out), lists and `Map`s (`{ $map }`); every other object of the IDE arrives as a `Handle<"its.class">` that can be passed
  back; a `Project` carries `name` and `basePath`, a `VirtualFile` `name` and `path`
- `attributes` fills the other XML attributes of a point's element (a tool window's `id`); the class attribute is the build's
- Only methods the file gives are overridden; a mistake fails the build naming the file, the point and the fix: an
  unknown point lists the nearest names, an `@ApiStatus.Internal` point needs `extensions: { allowInternal: true }`,
  a `@NonExtendable` one is refused, and a method that cannot be answered names what to use instead
- `bun run gen:extensions -- [--ide <IDE>] [--check]` writes `src/extensions/generated/extension-points.ts` from the model;
  `bun run test:extensions --ide <IDE>` generates a sample of the IDE's own points and has Gradle compile them

### How a method waits

The table is filled from the signature, then refined by `src/extensions/policy/policy-table.ts`, then by `options.waits`

| Policy             | When                                  | What happens                                                                                     |
| ------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `notify`           | `void` method                         | Returns at once; Node gets an event                                                              |
| `suspend`          | Kotlin `suspend` method               | Suspends until Node answers; nothing blocks                                                      |
| `wait-cancellable` | any other method (default)            | Polls for the answer, gives up when the progress is cancelled; on the UI thread bounded to 50 ms |
| `wait-edt-bounded` | UI-thread methods, by table or option | Waits `timeoutMs` (default 50) whatever the thread                                               |
| `cached`           | read over and over on the UI thread   | Answers the last answer and asks again behind it, at most once a second                          |
| constant           | a value instead of a function         | Written into the class                                                                           |
| `unsupported`      | the answer is an object of the IDE    | Build error naming the substitute                                                                |

When Node is late, throws or answers what the method's shape does not accept, the method answers its default (`false`,
`0`, `""`, an empty list, `null`, or the table's `defaultAnswer`), and the first failure of the extension goes to the IDE
log once; the platform never sees an error. Extensions are looked up by id on every call, so a development run that loads
them again replaces them

### Points that work

| Point                                                 | Status            | Notes                                                                                                    |
| ----------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------- |
| `com.intellij.postStartupActivity`                    | works             | `execute(project)` is awaited                                                                            |
| `com.intellij.backgroundPostStartupActivity`          | works             | the same, once the IDE is idle                                                                           |
| `com.intellij.editorFactoryListener`                  | works             | `editorCreated`, `editorReleased` notify; the event is a handle                                          |
| `com.intellij.spellchecker.bundledDictionaryProvider` | works             | `getBundledDictionaries` answers a list of strings                                                       |
| `com.intellij.toolWindow`                             | works with policy | `shouldBeAvailable`, `isApplicable` cached; `createToolWindowContent` notifies; `attributes: { id }`     |
| `com.intellij.statusBarWidgetFactory`                 | works with policy | adapter: `getId`, `getDisplayName`, `widgetText(project)`, optional `widgetTooltip`; refreshed every 2 s |
| `com.intellij.checkinHandlerFactory`                  | works with policy | adapter: `beforeCheckin({ commitMessage, name, basePath })` answers the reason to stop a commit          |
| `com.intellij.errorHandler`                           | works with policy | `submit` answers a boolean; its callback is a handle until the bridge can call it                        |
| `com.intellij.fileEditorProvider`                     | refused           | `createEditor` returns a `FileEditor`: use a tool window with a web view                                 |
| `com.intellij.configurationType`                      | refused           | its icon and factories are objects of the IDE: no adapter yet                                            |
| `com.intellij.fileBasedIndex`, `stubIndex`            | refused           | indexers run on indexing threads: keep the index in Node behind a language server                        |
| `com.intellij.typedHandler`, `braceMatcher`...        | refused           | per keystroke: the `languages` data shims                                                                |
| `com.intellij.iconProvider`, `fileIconProvider`       | refused           | painting never crosses to Node: SVG or PNG icons                                                         |

Refused up front, by their base type: lexers, parsers, syntax highlighters, annotators and inspections (use
`<name>.diagnostics.ts`), per-keystroke handlers, icon and cell renderers, formatting models, goto contributors and
weighers. Also refused: points of plugins other than the platform core and its VCS module, points that are only XML
attributes (use `declarative`), and a base type with an abstract method that returns an object of the IDE and has no adapter
The generator compiles every `com.intellij.*` point it accepts: 353 of the 2,443 in WebStorm 263 (`bun run test:extensions` with a large
`--count` and stride 1 proves them all; the default sample is 40)

### Limits

- A `val isX` of a Kotlin type cannot be told from `fun isX()` by the model: `KOTLIN_PROPERTY_MEMBERS` lists the known
  properties, and a build that fails with "overrides nothing" on an `isX` means one more entry
- A call that waits is not cancelled in Node when the platform gives up; its answer is dropped
- Handles of notifications stay until the app session ends; the bridge's table will own them (`ExtensionMarshal` takes
  the table as a constructor argument, which is the whole reconciliation)
- A dev server picks up an edit to a method at once, but a new method, point or constant needs the build to write the
  class again

## The reflective bridge

`import { bridge, currentProject, currentApplication, javaClass } from "intellij-svelte/bridge"`; the typed classes are
`import { Project, FileEditorManager, ... } from "intellij-svelte/bridge/types"` (one module each, `intellij-svelte/bridge/types/<package path>/<Class>` too)

```ts
bridge.call<Result>(spec: CallSpec): Promise<Result>
// spec: { kind: "root" | "static" | "method" | "new" | "getField" | "setField", class?, member?, target?, args?, descriptor?, thread?, signal? }
bridge.batch<Shape>(record: (b: BatchBuilder) => Shape, options?: { signal? }): Promise<Resolved<Shape>>
bridge.subscribe<Events>(topic: Topic<Events>, listener: Partial<Events>): Promise<() => void>
bridge.on<Handle>(handle: Handle, thread: ThreadDirective): Handle // the same object, its calls on that thread
bridge.release(handle): void
currentProject(): Promise<Project>; currentApplication(): Promise<Application>
isJavaObject(value): value is JavaObject; javaClassName(handle): string | undefined
```

- **Values.** `number`, `string`, `boolean`, `null`, arrays, `Map`s and plain objects cross by value; an enum is its constant's name;
  numbers must be whole and fit the parameter (a `long` is exact up to 2^53); any other object is a **handle** (`JavaObject`),
  typed by its class when the typings have it, whose methods are calls. A function cannot be sent: use `bridge.subscribe`
- **Overloads.** The host finds the member by exact JVM descriptor when `descriptor` is given (the generated statics give it
  whenever the argument count decides); otherwise by name and arity, then by what the arguments fit, then the most specific
  (`String` over `CharSequence`); when two still fit (`abs(int)` and `abs(long)`) the error lists the descriptors to pick from
- **Threads.** `thread: "edt" | "readAction" | "writeCommand" | "background"` per call. When it is left out the host uses what
  the member's own `@RequiresEdt`, `@RequiresReadLock`, `@RequiresWriteLock` and `@RequiresBackgroundThread` say (when the
  platform keeps them at run time), the UI thread for Swing and the IDE's UI packages, else a background thread (cancellable).
  `writeCommand` is one undoable command. A call that fails for lack of the lock says which `thread` to pass
- **Batch.** Calls are recorded, not made: `b(Class).staticMethod(...)`, `b.of(handle).method(...)`, `b.call({...})`,
  `b.project()`; a recorded result has the methods of its value, so calls chain, and a result may be an argument. Only what the
  function returns comes back. A call that fails ends the batch (`call 3 of 5: ...`); calls on one thread share one hop
- **Listeners.** `bridge.subscribe` connects to the topic's message bus and delivers each call, in order, with a snapshot of its
  arguments (objects as handles that live until released or collected). Delivery is asynchronous: a listener method that must
  return something (a `boolean` question) answers `false`, `0` or `null` to the IDE; only an interface that is not
  `@NonExtendable` or final can be listened to. Everything stops when the plugin does
- **Cancellation.** `signal` on `call` and `batch`: the host stops a call that has not begun and interrupts one that blocks
- **Policy.** `@ApiStatus.Internal` (the member or its class) and `@OverrideOnly` members are refused with the way to opt in,
  `bridge: { allowInternal: true }` in `intellij-svelte.config.ts`; the host reads the annotations from the class files, since
  the JVM does not keep them. A constructor of an abstract class is refused. Errors carry the Java exception's class, its message and the member
- **Typings.** `bun run gen:bridge --ide <IDE folder>` rewrites `src/bridge/generated` from the IDE's metadata model for the
  packages in `src/bridge/generate/curated.ts` (members hidden when `@Internal` or `OverrideOnly`, marked when deprecated);
  `bridge: { classes: ["com.example.Foo"] }` in the plugin's config writes typings for exactly those classes into
  `<outDir>/bridge/` at build (import `./.intellij-svelte/bridge/index.ts`). A class the model lacks (it holds the classes the
  extension points reach, so services like `ProjectRootManager` and `ApplicationManager` are not in it) is called with
  `bridge.call` and typed by hand

## Closed sets (`intellij-svelte/enums`)

Wherever an option, a prop or a call takes only a set of values, its type is exactly that set, so the editor offers
the members and refuses anything else, and the set is exported from `intellij-svelte/enums` under one name for the
value and the type (an `as const` object and its union, as the repository writes every closed set). A set the
IntelliJ Platform names keeps its names: the set is called after the platform's class and its members after the
platform's constants

```ts
import { defineToolWindow } from "intellij-svelte/entrypoints";
import { ToolWindowAnchor } from "intellij-svelte/enums";

export const toolWindow = defineToolWindow({ anchor: ToolWindowAnchor.LEFT }); // the same value as "left"
```

| Set                                     | What it is in the IntelliJ Platform                                | Taken by                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `ToolWindowAnchor`                      | `anchor` of `toolWindow`                                           | `defineToolWindow({ anchor })`                                                              |
| `SettingsParent`                        | `parentId` of a configurable                                       | `defineSettingsPage({ parent })`                                                            |
| `ActionGroup`                           | the group ids of `PlatformActions.xml`                             | `defineAction({ group })`, `parent` of `actionGroups`                                       |
| `GroupAnchor`                           | `anchor` of `add-to-group`                                         | `anchor` of `actionGroups`                                                                  |
| `ActionPlace`                           | `ActionPlaces`                                                     | `context.place` of an action's `run` (other places can appear)                              |
| `StatusBarAnchor`, `StatusBarPosition`  | the built-in widgets the `order` of `statusBarWidgetFactory` names | `defineStatusBarWidget({ anchor, position })`                                               |
| `DiagnosticSeverity`                    | the inspection `level`                                             | `defineDiagnostics({ level })`, `severity` of a diagnostic                                  |
| `ThemeParent`                           | the ids of the IDE's themes                                        | `defineTheme({ parent })`                                                                   |
| `FontStyle`                             | `fontType` of `TextAttributes` (`Font.PLAIN`, `BOLD`, `ITALIC`)    | `fontStyle` of a theme's text attributes                                                    |
| `HighlighterLayer`, `LineStatus`        | `HighlighterLayer`, the editor's change markers                    | `addHighlighters({ style: { layer } })`, `lineStatus`                                       |
| `ProgressLocation`                      | a background or a modal `Task`                                     | `withProgress({ location })`                                                                |
| `NotificationType`                      | `NotificationType`                                                 | `new Notification(title, { type })`                                                         |
| `MessageIcon`                           | the icons of `Messages`                                            | `showMessage` of `intellij-svelte/protocol`                                                 |
| `ThreadDirective`                       | the EDT, read and write actions, a background thread               | `thread` of a bridge call                                                                   |
| `ExtensionOs`                           | `ExtensionDescriptor.Os`                                           | `os` of `declarative.extensions` and listeners                                              |
| `ExtensionPointArea`                    | `area` of `<extensionPoint>`                                       | `area` of `declarative.extensionPoints`                                                     |
| `NotificationGroupDisplayType` and more | each Java enum an attribute of a typed extension point takes       | that attribute in `declarative.extensions`                                                  |
| The package's own                       | `FixScope`, `ProviderKind`, `StorageScope`, `ThemeColorKey`        | a fix's `scope`, `refreshProviders(kind)`, `defineSettings({ scope })`, `readThemeColors()` |

The enums of the typed extension points are generated with the rest of the typed manifest by `bun run gen:manifest`
into `src/manifest/generated/enums.ts`, one per Java enum, named after it (a nested one after its bean too:
`NotificationGroupEP.DisplayType` is `NotificationGroupDisplayType`); a constant keeps its Java spelling as the value
and is upper case as the member (`PolySymbolReferenceProblemKind.DEPRECATED_SYMBOL` is `"DeprecatedSymbol"`)

The entry only re-exports, so a plugin bundles the sets it imports and nothing more, and `import type` costs nothing;
the same sets are still exported beside the calls that take them (`ToolWindowAnchor` from `intellij-svelte/entrypoints`,
`HighlighterLayer` from `intellij-svelte/ide`)
