# intellij-svelte API reference

The deep reference; the [README](README.md) has the quick start and the overview

- [For coding agents](#for-coding-agents)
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

## For coding agents

**A plugin's layout**: `intellij-svelte.config.ts` and the folders of [Project layout](README.md#project-layout);
`examples/` holds working ones, and `intellij-svelte create <name>` writes a new one

**Entrypoints**: the file name in `entrypoints/` picks the kind, and each kind has one export, listed in
[Entrypoints](README.md#entrypoints). A folder named the same way holds an `index` file. A name that matches no kind is
ignored without an error, which is how `entrypoints/shared/` works, and why a misspelt suffix adds nothing

**Imports**

| From                                 | For                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `intellij-svelte/entrypoints`        | `defineConfig` and the other `define*` helpers                          |
| `intellij-svelte/components`         | [Components](README.md#components)                                      |
| `intellij-svelte/ide`, `/web-apis`   | [IDE APIs](README.md#ide-apis), [Web APIs](README.md#web-apis)          |
| `intellij-svelte/settings`, `/enums` | [Settings](#settings), [closed sets](#closed-sets-intellij-svelteenums) |
| `intellij-svelte/bridge`             | [Any IDE class](#the-reflective-bridge)                                 |
| `intellij-svelte/audio`              | [Speakers and microphones](#audio)                                      |
| `intellij-svelte/testing`            | [Testing](#testing)                                                     |

The full list is `exports` in `package.json`; each exported function's JSDoc and types are the reference

**Web view pages** under development: [`intellij-svelte/pages`](README.md#web-view-pages)

**Commands**

| In a plugin               | In this repository                 | Does                                          |
| ------------------------- | ---------------------------------- | --------------------------------------------- |
| `bun run dev`             | `bun run example <name or folder>` | Installed into your IDE, edits applied live   |
| `bun run build`           | `bun run build`                    | The plugin zip; here, the framework's `dist/` |
| `intellij-svelte prepare` | `bun run check`, `bun run lint`    | Generates the host project; here, the checks  |
|                           | `bun run build && bun run test`    | The tests                                     |

`dev` and `bun run example` run until stopped and write into the user's own IDE (`--sandbox` opens a separate one
instead; agents never run them without it or `--attach <scratch folder>`); to verify a change without an IDE, write a test with
[`intellij-svelte/testing`](#testing), or pass `--dry-run` to `bun run example`

**Rules for the framework itself** are in `CLAUDE.md`; adding a capability is [Extending](README.md#extending), and the
dev server's contract is `native/PROTOCOL.md`

**Pitfalls**

- Plugin code runs in Node with no DOM: use the components; an HTML element (`<div>`) shows as a red `Unknown tag <div>`
- Stdout carries the protocol to the IDE: log with `console`, never `process.stdout.write`
- Style with CSS, not props, using what [Styling](README.md#styling-with-css) supports
- Dialog calls (`alert`, `confirm`, `prompt`) return promises: `await` them
- Release what the IDE does not own (timers, sockets) in `onStop`, since `dev` runs the plugin again after edits
- In this repository, examples import the built package: after changing `src/`, build before running them by hand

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
- `style.stripeColor` marks the overview ruler (the error stripe at the editor's right edge) in that colour.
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
  `?raw` and `?url` work in `dev` and `build`; Vite's other import queries only in `build`, so do not use them
- Bundler: `@/` is the project folder (`rootAlias: false` turns that off), the project's `tsconfig` `paths` are
  honoured, and `defineConfig({ vite: { resolve: { alias: { lib: "src/lib" } } } })` adds aliases (a relative target is
  read from the project folder) for the build and for `dev`. No other `vite` option is accepted
- Height: a web view is `height` pixels tall (240 when left out) unless its
  parent stretches it; with `isAutoHeight` it is as tall as its page, which
  the injected script reports on every change, and a page can report a height
  of its own with `window.intellijSvelte.reportHeight(pixels)`
- A local page is served from the origin `https://intellij-svelte.localhost`, so a worklet or other file beside it is
  loaded by a relative name (`new URL("mic-worklet.js", location.href)`)
- Microphone and camera: `allow="microphone"` lets a local page call `getUserMedia({ audio: true })`, `allow="camera"` `getUserMedia({ video: true })`,
  and `allow={["microphone", "camera"]}` both in one request; each is refused without it, a request for a screen or tab is always refused,
  and so is a remote `http(s)` page
- Geolocation is not offered: the IDE's browser has no hook that answers a page's location request, so `navigator.geolocation` is refused (a `localhost` server, such as a
  page's development server, is allowed)

## Inputs

- `<HtmlPane html={...} onlinkclick={({ href }) => ...}>` is read-only formatted text that wraps to its width
- `<SvgImage svg={...} label="..." />` draws an SVG with the IDE's own vector renderer (JSVG), scaled down to the width it is given and never enlarged; the `svg` carries its own colours, so render it with the colours of `readThemeColors()` and again when the theme changes; `label` is required (the picture's accessible name) and `description` can say more; `isAnimating` plays the SVG's own `<animate>` elements while true
- `<Popup bind:isOpen placement="bottom" onclose>` is the IDE's popup: `{#snippet anchor()}` is what it opens beside, its children are what is in it, sized by their own CSS
- `<Tooltip>` is the IDE's tooltip with your components in it, over the first component of its `anchor` snippet
- The `tooltip` prop wraps long text; `.name::-intellij-tooltip { max-width: 280px }` sets where
- A `Button` takes components as children and lays them out like a `Panel`; `ScrollPane` scrolls past its `max-height`
- `<ScrollPane horizontalScrollBarPolicy="never" isStickingToEnd>` wraps its content and follows what is appended
- A `TextArea` wraps its lines to its width and takes a `placeholder`. With `onsubmit`, Enter submits and
  Shift+Enter is the new line; without it Enter is the new line
- `<TextArea isReadOnly>` shows text that can be selected and copied but not edited; `font-family: monospace` (or `sans-serif`, `serif`) picks the IDE's logical font of that kind
- `TextField` and `TextArea` take the keyboard with `focus()`: `bind:this={area}`, then `area.focus()`
- `<ComboBox isSearchable>` jumps to the item matching what is typed
- `<TextField suggestions={items}>` completes what is typed from a list under the field; a choice is its `onsubmit`; the list takes the field's
  `color`, `background-color` and `::selection` colors from CSS

## Accessibility

Every component takes `label`, `description` and `live`; the host sets them on the Swing component's `AccessibleContext`

- `label` is the name a screen reader says, without the role: `label="Recent chats"`, not "Recent chats button"
- Left out, the name is the first of the component's text, `tooltip`, `placeholder` and the words of its `icon` (`AllIcons.Vcs.History` is "History"); an icon-only control should still say what it does
- `description` is what is said after the name; left out it is the `tooltip`, when the tooltip says more than the name
- `live="polite"` (or `"assertive"`) makes the IDE's screen reader announcer say the name again whenever it changes after `live` is set, without moving the focus: a status line, a progress text, an error.
- `findUnnamedWidgets(ide.ops)` from `intellij-svelte/testing` lists every button, field, list, tree, table or web view that has no label, text, tooltip, placeholder or icon: assert it is empty in a plugin's tests
- What you put inside a `Button` (labels, panels) hovers and presses it, tooltips of their own included; a button inside it is pressed on its own
- `Tabs` has `onclick` for a click on a title, the selected one included (`onchange` says only that the selection moved)
- A component's own `cursor` holds whatever its parent's is. On `Tabs`, `cursor: pointer` shows over the tab titles only
- A button the stylesheet gives a background draws a 2 px focus ring while it holds the focus, and a `Reveal` does not animate while a screen reader is active
- Keyboard: Tab and Shift+Tab move between components, Enter activates a `List`, `Tree` or `Table` row, Escape closes a `Popup`, and a `Dialog` is the IDE's own, which traps nothing and returns the focus when it closes. Components that are not controls take no focus
- `Switch` is the IDE's on/off switch for a setting that applies at once, with its child as the text beside it (`isSelected`, `onchange`)
- The accessible state (checked, expanded, selected) is Swing's own, so `CheckBox`, `ComboBox`, `Tree` and `Tabs` report it with no prop
- Colors your stylesheet sets are yours to check: the host does not adjust them; keep text at 4.5:1 against its background, and do not carry meaning in color alone

```svelte
<Button icon="AllIcons.Vcs.History" label="Recent chats" onclick={openRecents} />
<Label live="polite">{status}</Label>
```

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
that editor, with `dispose()`, and when the plugin stops. `onDispose` in the
options runs when the editor closes it, so the stale handle can be dropped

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
`id: "CodeWalkthrough.NextStep"` keeps the id an earlier plugin gave the action, so a user's keymap entry carries over; `actionId("name")` returns it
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

## Lists, trees, tables and dialogs

`List`, `Tree` and `Table` are the IDE's own controls, so selection, keys, speed search and scrolling are the platform's.
Each draws a row as plain text, or as components of yours through a snippet; how it looks is CSS, as for every component

```svelte
<List items={names} bind:selectedIndex>
  {#snippet row({ item, index })}<Label icon="AllIcons.FileTypes.Text">{item}</Label>{/snippet}
</List>
<Tree nodes={[{ id: "src", label: "src", isExpanded: true, children: [{ id: "src/a.ts" }] }]} bind:selectedId>
  {#snippet node({ id, label })}<Label>{label ?? id}</Label>{/snippet}
</Tree>
<Table columns={[{ id: "name", title: "Name", text: row => row.name }]} rows={people} bind:selectedIndex />
<Dialog bind:isOpen title="Rename" okText="Rename" error={name ? null : "Type a name"} onok={rename}>
  <TextField bind:value={name} />
</Dialog>
<SearchField bind:value={query} history={recent} onsubmit={search} />
```

- A snippet's content is drawn in the row (a rubber stamp, as in Swing): it shows and sizes the row, but the controls inside
  it do not take clicks; select with `onselect` and act on the id or index. The row grows to what the snippet draws
- `Tree`: `nodes` is `{ id, label?, children?, isExpanded? }`; the id names a node in `selectedId`, `onselect`
  and `onactivate` (`{ id }`). What the user opened is kept when `nodes` changes; `isExpanded` applies the first time a node appears
- `Table`: a `cell({ row, rowIndex, column, columnIndex })` snippet draws a cell; without it each column's `text(row)` is shown. `onselect` and `onactivate` carry the row's index
- `Dialog` is a modal `DialogWrapper`: its children are the content, shown while `isOpen` (set to false when the user ends it). `error`
  disables OK and shows why; `onok` and `oncancel` report how it ended; `title`, `okText` and `cancelText` name it
- `SearchField` is the IDE's search field with a magnifier, a clear button and a history list (`history`; Enter adds to it)
- Under `dev` all of this applies live: the Svelte side is the framework's hot module; a host class that only changes a
  method body is swapped in, while one that adds a member (a new tag or attribute name) reloads the plugin once

## Inputs a dev server cannot apply

- `prebuild: "bun run build:web"` in the config runs in the project folder before `prepare`, `build` and `dev` generate
  anything, once at the start of `dev`; the watcher's own regeneration does not run it. A failing command stops the run
  and names itself. It is not watched: an edit of what it writes is picked up by the project watchers, not by rerunning it
- `watch: ["../shared"]` in the config names folders beside the project whose sources the plugin imports; an edit in one
  generates the host again, as an edit inside the project does
- An edit of a file inside `node_modules` (a dependency's `.js`, `.mjs`, `.cjs`, `.json`, `.ts`, `.svelte` or `.css`
  file, not `.bin`, `.cache` or `.vite`) reloads what imports it; the Rust server must be rebuilt to see this, which
  `dev` does only when it starts
- `vite.resolve.alias` in the config is the one place an alias for a `.svelte` file can live (a `tsconfig` `paths` entry
  does not reach a `.svelte` import); a target outside the project root is watched too, so an edit there is applied
  without a restart
- The generated entry accepts the `_locales` catalogs itself, so an edit of a message swaps the text in place: no
  restart of the app, no starting page. An app's own module that imports a catalog can do the same with
  `import.meta.hot?.accept(["./messages.json"], modules => ...)`; the files must be written out in the call, because
  the server reads the accepted files from it
- A popup that is open when an edit replaces the component around it stays open: the host keeps the IDE popup for a
  moment and gives it to the popup widget that takes its place at the same anchor, and the app keeps the popup's open
  state across the swap. A popup the app closes, or that no new widget takes, closes
- A JSON import written `with { type: "json" }` is served as JSON, whatever version of the module is loaded
- An edit of the framework's own `src/cli` or `src/dev` (a linked framework) is said once in one line: the running `dev`
  process has them loaded, so they apply when `dev` is started again

`dev` says one line, once, when the lockfile, the framework's Rust servers or its build script change; nothing is
reloaded. A plugin's own dev scripts can say the same with `noticeRestartInputs` from `intellij-svelte/pages`:

```ts
noticeRestartInputs({ inputs: [{ path: "scripts/dev.ts", advice: "restart `dev` to apply it" }] });
```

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
- The host reads each element's resolved style from the `style` attribute (`WireKey` in `src/protocol/names/wire-keys.ts`), and
  reports the size of each root as a `resize` event, so `@media (width)` has something to compare with
- Sizes: `width`, `min-width` and `max-width` take `px` or `N%`; the layout resolves a percent against the parent's width,
  so a component never measures itself (a wrapping text pane takes its width from `width: 100%`). `align-self`
  (`auto`, `start`/`flex-start`, `center`, `end`/`flex-end`, `stretch`) overrides the parent's `align-items` for one
  child; it does not apply in a grid
- Motion is CSS and runs in the host, never per frame in the app: `transition: <property> <time> [easing] [delay]` (a
  list, or `none`) for sizes, margin, padding, `color`, `background-color`, `font-size` and `all`; `animation` and its
  longhands (`animation-name`, `-duration`, `-delay`, `-timing-function`, `-iteration-count`, `-direction`,
  `-fill-mode`) with `@keyframes` (`from`, `to`, percentages). A node that is off screen, or a user with a screen reader,
  takes the style at once. Swing has no opacity or transform, so those do not animate (`transition: opacity` is
  rejected); one animation per element; Svelte's `transition:`, `in:`, `out:` and `animate:` are not supported (use CSS)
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

## Audio

`intellij-svelte/audio` plays and records sound through the machine the IDE runs on, with no web page and no browser:
the host opens the speakers and the microphone with `javax.sound.sampled`, and the plugin sends and receives 16-bit
little-endian PCM. It does not decode MP3 or any other format: decode in the plugin, play the PCM

```ts
import { AudioInput, AudioInputError, AudioOutput, AudioPlayer, listAudioInputs } from "intellij-svelte/audio";

// A clip, with the surface of an HTMLAudioElement: play, pause, currentTime (assign to seek), duration, ended
const player = new AudioPlayer();
await player.load({ pcm, sampleRate: 24_000, channels: 1 });
player.addEventListener("timeupdate", () => highlight(player.currentTime));
await player.play();

// Streamed sound, such as a voice conversation: queue chunks as they arrive
const output = await AudioOutput.open({ sampleRate: 24_000, channels: 1 });
output.write(chunk);
output.flush(); // the listener spoke over it: drop what is queued
const { playedFrames, writtenFrames } = await output.status(); // counted since the last flush

// The microphone, mono, in chunks of about 50 ms with their level (0 to 1)
const devices = await listAudioInputs();
try {
  const input = await AudioInput.open({ sampleRate: 16_000, deviceId: devices[0]?.id });
  input.ondata = ({ pcm, level }) => send(pcm, level);
  input.onerror = error => notify(error.message); // the device went away
} catch (error) {
  if (error instanceof AudioInputError) {
    console.log(error.reason); // "denied" | "missing" | "busy" | "failed"
  }
}
```

- `AudioPlayer` feeds the speakers about two seconds ahead and asks the host how far they have got every 40 ms, so
  `currentTime` and `timeupdate` follow what is heard (a word highlight can ride on them) and a seek or a pause costs
  little. Events: `play`, `pause`, `ended`, `timeupdate`. After `ended`, `paused` is true and `play()` starts again
- `AudioOutput.write` never waits: the host queues the PCM and a daemon thread feeds the line. `close()` releases it;
  everything still open when the app ends is closed by the host
- `AudioInput.open` rejects with an `AudioInputError` whose `reason` is `AudioInputFailure`: `denied` (the system or the
  IDE may not use the microphone: allow it in the system's privacy settings), `missing` (no such device), `busy`
  (another program holds it) or `failed`. Its `message` says what to do, so it can be shown as it is, for instance in a
  `Notification`. A device that only captures at a multiple of `sampleRate` is averaged down by the host
- The IDE shows no permission prompt of its own: Windows and Linux let Java use the microphone unless the system's
  privacy settings forbid it, and macOS asks once for the IDE. Ask the user inside the plugin before the first
  `AudioInput.open` (`confirm`, from `intellij-svelte/web-apis`) when the plugin wants consent of its own
- A device id is the name the system gives the microphone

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

Six more entrypoints give an editor what a language plugin gives it, from text alone
Each is a **provider**: it names the files it covers and answers for one of them at a time

| File                    | What it is                                                                   | `run` returns                      |
| ----------------------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| `<name>.diagnostics.ts` | Problems underlined in the editor, with fixes; one inspection each           | `[{ start, end, message, fixes }]` |
| `<name>.inlays.ts`      | Small pictures inside a line (a colour swatch, an icon preview)              | `[{ offset, image }]`              |
| `<name>.completion.ts`  | Suggestions at the caret                                                     | `[{ label }]`                      |
| `<name>.hover.ts`       | Documentation for the text under the pointer, or at the caret                | `{ start, end, html }` or `null`   |
| `<name>.intentions.ts`  | Alt+Enter actions at the caret: the first is the entry, the rest its options | `[{ title, edits }]`               |
| `<name>.references.ts`  | Links to files or places in files: Ctrl+click and find usages                | `[{ start, end, target }]`         |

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

## Internationalization (`intellij-svelte/i18n`)

Messages work as in a Chrome extension (`chrome.i18n`), so the catalogs, `getMessage` and `__MSG_name__` are the ones a web developer already knows.

```text
_locales/en/messages.json     the default locale (config: i18n.defaultLocale)
_locales/he/messages.json     { "greeting": { "message": "שלום, $NAME$", "placeholders": { "name": { "content": "$1" } } } }
```

```ts
// intellij-svelte.config.ts
i18n: {
  defaultLocale: "en";
} // dir "_locales", bundle "messages.PluginBundle"

// anywhere (Svelte or TypeScript), typed by the default catalog
import { i18n } from "intellij-svelte/i18n";
i18n.getMessage("greeting", "Avi"); // "Hello, Avi"; "" for a missing name, as in Chrome
```

| API                                                                                                          | What it does                                                                                                   |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `i18n.getMessage(name, substitutions?)`                                                                      | `$name$` placeholders, `$1`..`$9` from a string or a list, `$$` is a dollar sign                               |
| `i18n.getUILanguage()`                                                                                       | The IDE's language as a BCP 47 tag (`he`, `en-US`); it follows the IDE (`environmentChanged` carries `locale`) |
| `i18n.getAcceptLanguages()`                                                                                  | The UI language, then what it falls back to                                                                    |
| `i18n.detectLanguage(text)`                                                                                  | `{ isReliable, languages: [{ language, percentage }] }` by script and common words (a heuristic, not a model)  |
| `i18n.onLanguageChanged(listener)`                                                                           | Calls back when the host reports another language                                                              |
| `@@ui_locale`, `@@bidi_dir`, `@@bidi_reversed_dir`, `@@bidi_start_edge`, `@@bidi_end_edge`, `@@extension_id` | Predefined messages: use `@@bidi_dir` for a view's `dir`                                                       |
| `defineI18n({ catalogs, defaultLocale })`                                                                    | A separate instance (tests, libraries) with the same methods and `getMessageIn({ name, locale })`              |

- **Fallback**: per message, not per locale: a name missing from `he` is read from `he`'s parents and then from the
  default locale (the developer's own text), and a language with no catalog gets the default's. `i18n.getDefaultMessage(name)`
  reads the default locale whatever the IDE's language; a tool window is registered under its default-locale title, so
  `__MSG_name__` as a `toolWindows` key resolves the same way as in `plugin.xml`. The locale is the IDE's; a language
  change applies after the IDE restarts
- **Lookup order** is `xx_YY`, then `xx`, then the default locale, as Chrome does; names are matched without case, a `$0` or a `$name` with no closing `$` stays as written, and more than nine substitutions give an empty string
- **Same as the others**: `src/i18n/conformance.cases.ts` is the same file in `vscode-svelte` and `winui-svelte`, and each runs it over its own `chrome.i18n`, so the three agree on substitution, fallback and the `@@` names
- **Typed names**: declare `interface Register { messages: typeof import("./_locales/en/messages.json") }` in a `declare module "intellij-svelte/i18n"` block (like `Register` of `entrypoints`) and a wrong name fails `tsrs`. The build installs the catalogs for you: nothing to call.
- **Manifest strings**: write `__MSG_name__` in an action's or group's `text` and `description`, a settings page's `title`, a tool window's `title`, and the build moves it into the IDE's own mechanism: `messages/PluginBundle.properties` (default) and `PluginBundle_he.properties`, a `<resource-bundle>`, the keys `action.<id>.text`, `group.<id>.text` and `toolwindow.stripe.<title>`, and `key="name"` on a settings page. Any other `__MSG_name__` in `plugin.xml` becomes the default locale's text. A name missing from the default catalog stops the build and names it.
- **Checks**: the build fails when a locale lacks a name the default has, has one it does not, or uses a `$n` slot the default does not (a locale may leave one out). Tests can call `catalogProblems({ catalogs, defaultLocale })` and `unusedMessages({ catalog, sources })` (`src/i18n/build/problems.ts`).
- **Dev**: the `_locales` folder is watched; an edit regenerates the host project, the `.properties` apply as every resource does, and the entry module re-runs `i18n.configure` through the usual hot path. The language itself changes only with the IDE (Settings, Appearance, Language and Region; the IDE restarts for it), and `environmentChanged` carries it on connect.
- **Plurals and numbers**: Chrome has none, so write two names (`items_one`, `items_other`) and pick with `Intl.PluralRules`; format dates, numbers and relative times with `Intl` and `i18n.getUILanguage()`.
- **Wire**: `environmentChanged` gained `locale`, so `PROTOCOL_VERSION` is 14.
