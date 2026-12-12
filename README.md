# intellij-svelte

![The intellij-svelte logo](assets/logo.svg)

[![npm version](https://img.shields.io/npm/v/intellij-svelte)](https://www.npmjs.com/package/intellij-svelte)

Svelte 5 UI for IntelliJ Platform plugins: tool windows, actions, settings pages, editor features and background work
written in Svelte and TypeScript, shown as native Swing components, with no Kotlin to write

## Start developing

In a clone of this repository, one command installs a plugin into your own IDE and keeps it current; it builds the
framework first when `dist/` is missing or out of date, builds the dev server (needs [Rust](https://rustup.rs)), and
finds the installed IDE by itself

```sh
bun install
bun run example todo                # any folder of examples/, or the folder of your own plugin
bun run example todo --sandbox      # in a sandbox IDE, leaving your own untouched
bun run example todo --dry-run      # only print the IDE found and the commands
```

`--ide`, `--sandbox`, `--open` and `--attach` are passed to [`dev`](#dev-server); a relative folder is read from the repository root
Coding agents start at [API.md](API.md#for-coding-agents)

## Examples

Start with a showcase: a whole plugin that solves one problem, with a README of its own

| Showcase                                        | Problem                                     | Shows                                                                                                           |
| ----------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [env-keeper](examples/env-keeper/README.md)     | `.env` drifts from `.env.example`           | custom editor, index, completion, hover, diagnostics, inline completion, project tree, settings                 |
| [script-deck](examples/script-deck/README.md)   | Running `package.json` scripts              | tool window, list with row components, status bar, action and shortcut, run configuration, per-project settings |
| [commit-guard](examples/commit-guard/README.md) | Bad commit messages and leftover `debugger` | commit check, VCS Log column, diagnostics with fixes, components styled with CSS                                |

The small ones each teach one thing

| Example                                       | Teaches                                                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [hello](examples/hello)                       | the smallest plugin: one tool window                                                                                  |
| [todo](examples/todo)                         | tool window, settings, actions, i18n, templates, styling                                                              |
| [csv-table](examples/csv-table)               | a custom editor                                                                                                       |
| [language-mini](examples/language-mini)       | the editor features, one file each, incl. surround with components, symbol docs, editor previews, enriched completion |
| [language-grammar](examples/language-grammar) | a language with its own parser                                                                                        |
| [language-data](examples/language-data)       | a language without code                                                                                               |
| [css-completion](examples/css-completion)     | completion, hover and diagnostics for CSS, value previews and custom cursors                                          |
| [gated-mini](examples/gated-mini)             | `activeWhen: { dependsOn }`, a plugin that only runs in projects that depend on a package                             |
| [icon-preview](examples/icon-preview)         | inlays, hover and completion with pictures                                                                            |
| [cosmetics](examples/cosmetics)               | file icons, tab colours, badges, gutter icons                                                                         |
| [runner-mini](examples/runner-mini)           | run configurations and a debugger                                                                                     |
| [vcs-mini](examples/vcs-mini)                 | a version control                                                                                                     |
| [walkthrough-mini](examples/walkthrough-mini) | embeds in the editor and a web view                                                                                   |
| [theme-mini](examples/theme-mini)             | a theme                                                                                                               |
| [theme-css](examples/theme-css)               | a theme written in CSS                                                                                                |
| [canvas-mini](examples/canvas-mini)           | drawing on a canvas                                                                                                   |
| [gpu-mini](examples/gpu-mini)                 | 3D with WebGPU                                                                                                        |
| [bridge-mini](examples/bridge-mini)           | any IDE class from TypeScript                                                                                         |
| [java-mini](examples/java-mini)               | Java and Kotlin libraries                                                                                             |
| [extensions-mini](examples/extensions-mini)   | any extension point                                                                                                   |
| [greetings](examples/greetings)               | an extension point of your own                                                                                        |

## Quick start

You need Node 24 or newer, [Bun](https://bun.sh) and an IDE of build 262 or newer (WebStorm, IntelliJ IDEA...) to build
against. A release brings its Node addons and dev servers prebuilt for Windows, macOS and Linux (glibc) on x64 and
arm64, the latter as optional dependencies named `intellij-svelte-<platform>-<arch>`; elsewhere, or when optional
dependencies are skipped, they are compiled on first use, which needs [Rust](https://rustup.rs)

```sh
bunx intellij-svelte create my-plugin     # a folder with one tool window, ready to run
cd my-plugin
bun install
bun run dev --ide "C:/Program Files/JetBrains/WebStorm"      # installs into that IDE, updating as you edit
bun run build --ide "C:/Program Files/JetBrains/WebStorm"    # the zip, in .intellij-svelte/host/build/distributions
```

The IDE folder can also come from `INTELLIJ_SVELTE_IDE_HOME`
`create` writes `package.json`, `tsconfig.json`, `intellij-svelte.config.ts` and a tool window in the folders below;
before you publish, give the manifest in the config your own `id` (a reversed domain you own, like `com.acme.my-plugin`) and vendor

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

## Entrypoints

A plugin is the files in `entrypoints/`, like WXT; every one is optional, and the build writes `plugin.xml` from them

| File                            | What it is                                                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<name>.toolwindow.svelte`      | A tool window: `export const toolWindow = defineToolWindow({ title, anchor, icon })` in its module script                                                            |
| `<name>.action.ts`              | An action: `export const action = defineAction({ text, shortcut, run() {} })`                                                                                        |
| `<name>.settings.svelte`        | A page of the Settings dialog; `export const settingsPage = defineSettingsPage({ title, parent })` is optional                                                       |
| `<name>.editor.svelte`          | An editor tab: `defineEditor({ title, filePatterns, placement })`; the component gets the `document` prop                                                            |
| `background.ts`                 | Runs when a project opens: `export const background = defineBackground(() => {})`                                                                                    |
| `<name>.diagnostics.ts`         | Problems underlined in the editor, with fixes: `defineDiagnostics({ filePatterns, run })`                                                                            |
| `<name>.inlays.ts`              | Small pictures inside a line: `defineInlays({ filePatterns, run })`                                                                                                  |
| `<name>.completion.ts`          | Suggestions at the caret: `defineCompletion({ filePatterns, run })`; `enrich: true` decorates the IDE's own row of that name                                         |
| `<name>.typing.ts`              | What the editor does as you type: `defineTypingRules({ filePatterns, autoClosingPairs, replacements, onEnterRules, onTyped })`                                       |
| `<name>.inline-completion.ts`   | Grey ghost text taken with Tab, whole or streamed: `defineInlineCompletion({ filePatterns, run })`                                                                   |
| `<name>.hover.ts`               | Documentation under the pointer: `defineHover({ filePatterns, run })`                                                                                                |
| `<name>.intentions.ts`          | Alt+Enter actions at the caret, each a title and text edits: `defineIntentions({ filePatterns, run })`                                                               |
| `<name>.references.ts`          | Links to files and places: `defineReferences({ filePatterns, run })`                                                                                                 |
| `<name>.structure.ts`           | Structure view and breadcrumbs from ranges: `defineStructure({ filePatterns, languages?, run })`                                                                     |
| `<name>.colors.ts`              | Gutter swatches that open the color picker: `defineColors({ filePatterns, run, present? })`                                                                          |
| `<name>.symbols.ts`             | Names for Go to Class, Symbol and File: `defineSymbols({ run })`                                                                                                     |
| `<name>.index.ts`               | An index of your own: `defineIndex({ filePatterns, entries })`, read with `queryIndex` and `allIndexKeys`                                                            |
| `<name>.search.ts`              | A tab of Search Everywhere, one per plugin: `defineSearch({ title?, run? })`                                                                                         |
| `<name>.statusbar.ts`           | A status bar widget, live from Node: `export const statusBar = defineStatusBarWidget({ text }); statusBar.update({ text })` (`.svelte`: a click opens it as a popup) |
| `<name>.icons.ts`               | The icon of the files whose name matches a pattern: `export const icons = defineFileIcons({ "*.toy": "icons/toy.svg" })`                                             |
| `<name>.icons.ts`               | Or icons worked out in Node, painted from a cache: `export const icons = defineIconProvider({ filePatterns, run })`                                                  |
| `<name>.tabs.ts`                | The colour and tooltip of editor tabs by file name: `export const tabs = defineEditorTabs({ "*.test.*": "#2e7d32" })`                                                |
| `<name>.badges.ts`              | A text after the name of files and folders in the project view: `export const badges = defineProjectBadges({ "*.test.*": "test" })`                                  |
| `<name>.tree.ts`                | Badges, hidden files, groups and nodes of the project view: `defineTreeDecorator({ filePatterns, run, children })`                                                   |
| `<name>.injection.ts`           | Another language inside strings: `defineInjection({ into: { filePatterns, pattern }, language })`                                                                    |
| `<name>.extension.ts`           | Any extension point of the IDE: `export const extension = defineExtension("com.intellij.<point>", { ... })`                                                          |
| `<name>.point.ts`               | An extension point of your own: `export const point = defineExtensionPoint({ name, methods })`                                                                       |
| `<name>.theme.ts`               | A theme: `export const theme = defineTheme({ name, colors, ui, editorScheme })`; no `isDark` makes light and dark                                                    |
| `<name>.postfix.ts`             | Postfix completion, `expr.key`: `definePostfixTemplates({ filePatterns, languages, templates })`                                                                     |
| `<name>.surround.ts`            | Surround With: `defineSurroundTemplates({ filePatterns, languages, templates })`                                                                                     |
| `<name>.template-functions.ts`  | Live template functions: `defineTemplateFunctions({ functions })`                                                                                                    |
| `<name>.hierarchy.ts`           | Type and Call Hierarchy: `defineHierarchy({ filePatterns, languages, prepare, type, call })`                                                                         |
| `<name>.rename.ts`              | Shift+F6 as text edits, with a preview: `defineRename({ filePatterns, prepare, run })`                                                                               |
| `<name>.refactoring.ts`         | Extract, Inline, Move, Change Signature: `defineRefactorings({ filePatterns, languages, move })`                                                                     |
| `<name>.column.ts`              | A column of the VCS Log: `defineLogColumn({ title, values })`                                                                                                        |
| `<name>.vcs.ts`                 | A version control: `export const vcs = defineVcs({ name, rootMarker, changes, contentBefore, commit })`                                                              |
| `<name>.buildsystem.ts`         | A build system the IDE imports projects of, like Gradle's: `defineBuildSystem({ name, projectFile, resolve, run })`                                                  |
| `<name>.formatter.ts`           | Reformat Code and Optimize Imports: `defineFormatter({ filePatterns, run, formatRange, optimizeImports })`                                                           |
| `<name>.code-style.ts`          | Indentation and right margin, no code runs: `defineCodeStyle({ filePatterns, tabWidth, rightMargin })`                                                               |
| `<name>.projecttemplate.svelte` | A New Project template: `defineProjectTemplate({ title, values, validate, generate })`; the component is the wizard step                                             |
| `<name>.filetemplate.svelte`    | A New menu wizard: `defineFileTemplate({ title, values, generate })`; the component is the dialog                                                                    |
| `<name>.checkin.ts`             | A check the Commit runs: `export const checkin = defineCheckinHandler({ beforeCheckin, afterCheckin })`                                                              |
| `<name>.buildtool.ts`           | A build tool whose files the IDE watches: `export const buildTool = defineBuildTool({ name, settingsFiles, reload })`                                                |
| `<name>.sdk.ts`                 | An SDK type: `export const sdk = defineSdk({ name, executable, homes })`; a folder that holds the program is an SDK                                                  |
| `<name>.facet.ts`               | A facet of a module, offered where a file is found: `export const facet = defineFacet({ name, detect })`                                                             |
| `<name>.run.ts`                 | A run configuration type: `export const runConfiguration = defineRunConfiguration({ options, editor, run, producer })`                                               |

`intellij-svelte.config.ts` exports `config = defineConfig({ manifest, ... })`: the manifest is the plugin's identity;
`declarative`, `resources` and `languages` hold what needs no code (below)
Entrypoints are read through the bundler's own resolver, so `vite.resolve.alias`, `tsconfig` `paths`, `.ts` and `.svelte`
imports resolve the same in discovery, `dev` and `build`: what builds also discovers
Each kind is detailed in [API.md](API.md); `examples/todo` uses the first four, `examples/language-mini` the five editor kinds and the editing kinds, `examples/css-completion` the CSS of the components in the editor, `examples/cosmetics` the icons, tabs and badges, gutter icons and a styled notification

An option or a call that takes a closed set (a tool window's `anchor`, a page's `parent`, a highlighter's `layer`)
takes a member of `intellij-svelte/enums`, named as the IntelliJ Platform names it: `anchor: ToolWindowAnchor.LEFT`, the
same value as `"left"`. Every set is in [API.md](API.md#closed-sets-intellij-svelteenums)

## Components

From `intellij-svelte/components`; inputs are bindable (`bind:value`, `bind:isSelected`, `bind:selectedIndex`)

| Kind    | Components                                                                                                                                |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Layout  | `Panel`, `ScrollPane`, `Splitter`, `Tabs`, `Tab`, `Separator`                                                                             |
| Display | `HtmlPane`, `Icon`, `Label`, `Link`, `ProgressBar`, `Spinner`, `SvgImage`, `Canvas`, `WebView`                                            |
| Input   | `Button`, `TextField` (`isPassword`), `SearchField`, `NumberField`, `Slider`, `TextArea`, `CheckBox`, `ComboBox`, `List`, `Tree`, `Table` |
| Overlay | `Popup`, `Tooltip`, `Dialog`                                                                                                              |

Text works as a child, as in HTML:

```svelte
<Panel style="display: flex; color: gray">Hello <Label isBold>world</Label></Panel>
```

In `Panel`, `Tab`, `ScrollPane`, `Splitter`, a cell and a `Button` that also holds elements, each run of text is a child in its
place: it inherits the parent's font and color, no selector matches it, and white space collapses. `Label`, `Link`,
`CheckBox`, `Switch`, `Radio` and a `Button` with text alone show their text as their own, and no elements inside it
(except `Button`)

How a component looks and where it sits is [CSS](#styling-with-css), not props
`<Icon name="AllIcons.Actions.Copy" />` draws an icon of the IDE, and `Button`, `Label`, `Link` and `Tab` take `icon` (a name, completed from the IDE's own catalogue) or `iconSrc` (an `.svg` or `.png` path); see [Icons](API.md#icons)
A `WebView` shows a page in the IDE's browser; using it is all the plugin does, the build adds the browser dependency
The dependency is optional: in an IDE with no built-in browser, such as Android Studio, the plugin still loads, the view
says why it is empty, and `onunavailable` reports a `WebViewUnavailableReason`; `offscreen.createDocument` and
`documentPictureInPicture.requestWindow` reject there with a `NotSupportedError`

## Styling with CSS

Layout, spacing, color and responsiveness are CSS, never props: a component's `<style>`, or a `.css` file you import, with
`class`, `id` and `style` on any component. The tag names are the selectors for a kind of component (`panel`, `label`,
`button`, `text-field`, `check-box`...)

```svelte
<Panel class="form">
  <Panel class="row">
    <TextField class="grow" bind:value={token} placeholder="Sync token" />
    <Button onclick={save}>Save</Button>
  </Panel>
</Panel>

<style>
  .form { display: flex; flex-direction: column; gap: 12px; padding: 12px }
  .row { display: flex; gap: 8px }
  .grow { flex: 1 }
  @media (prefers-color-scheme: dark) { .form { background-color: #2b2d30 } }
  @media (width <= 600px) { .row { flex-direction: column } }
</style>
```

- A component's `<style>` is scoped to that component, as in Svelte: the build adds a scope class to every component
  instance the file writes, at build time, so `.title` styles only this file's instances and a `.title` in another
  component does not collide. Tag selectors (`button`) are scoped too, `:global(.x)` and `:global { }` escape the scope,
  and a class does not reach into a child component unless the child takes a `class` prop and puts it on its root (an
  array or object value works, as `clsx` reads it; the scope class travels with it)
- A `.css` file imported with `import "./shared.css"` (from a `.svelte` or `.ts` file) or `@import "./shared.css"` is
  global to the plugin, like the web; it registers once however many files import it, is replaced live by a hot update,
  and reports by file, selector and property like a `<style>`
- Modern CSS: native nesting (`&`, nested rules, nested `@media`), `@media` with range syntax, `and`, `or`, `not`, `@layer`,
  `:is()`, `:where()`, `:has()`, `:not()` with selector lists, `@container`, `@scope`, `aspect-ratio`, custom properties with `var()` fallbacks, `calc()`, `min()`, `max()`,
  `clamp()` over px, `light-dark()`, every web color (the names, `hsl()`, `hwb()`, `lab()`,
  `lch()`, `oklab()`, `oklch()`, `color()`, `color-mix()` in any of those spaces, relative colors such as
  `hsl(from var(--accent) h s calc(l - 10))`), one side of a border (`border-left`, `border-inline-start`), and the logical properties (`padding-inline`, `margin-block`,
  `inline-size`...); `position` (`relative`, `absolute`) with `inset`, `z-index`, `order`, `flex-wrap` and grid areas.
  `position: fixed`/`sticky` and `overflow: visible`/`scroll`/`auto` do nothing and warn (use the scroll pane element
  to scroll), as do `backdrop-filter`, `mix-blend-mode` and the 3D properties, which Swing cannot paint
- Backgrounds, transforms and filters are painted by the panel an element is in, so they show within its bounds. A
  `transform` changes only the picture: the layout and the mouse keep the element where it is. A background picture is a
  file of the plugin or a base64 `data:` URI (png, jpeg, gif, bmp, svg; an SVG is drawn at its own size, then scaled);
  inputs, lists, trees and tables fill their own background, so put a picture on a panel around them
- `transition` and `@keyframes` move sizes, margins, paddings, colors, `font-size`, `opacity`, `transform` (with
  `translate`, `rotate`, `scale` and `transform-origin`), `filter` and `background-position` and `background-size`;
  `background-image` swaps half way, as do two transforms or filters whose functions do not pair up. `@starting-style`
  (around rules or inside one) is what an element moves from when it first shows, and each time `display: none` ends
- `@media` features: `width`, `height`, `aspect-ratio`, `orientation`, `resolution`, `prefers-color-scheme`,
  `prefers-reduced-motion`, `prefers-contrast`, `prefers-reduced-transparency`, `forced-colors`, `hover`, `pointer` (and `any-`),
  `color`, `monochrome`, `color-gamut`, `scripting`, `update`, `display-mode`; `matchMedia()` reads the same evaluator. The
  host reports the theme, the surface size and, on connect and on every change, the rest (`environmentChanged`): `resolution`
  is the IDE's scale, `prefers-contrast` and `forced-colors` follow a high contrast theme (the IDE's, or Windows' own),
  `hover` and `pointer` are a mouse, `color` is the screen's bits per channel, and `prefers-reduced-motion` is
  Windows' "Animation effects" switch. No platform API tells `prefers-reduced-transparency` (nor, off Windows, reduced
  motion), so a query on it (and on anything else the platform cannot answer) matches nothing and the first one logs a warning naming the feature
- `@container`: `container-type` (`size` or `inline-size`), `container-name` and the `container` shorthand make an element a
  container; `@container (width > 400px)` and `@container card (400px <= inline-size)` ask the nearest ancestor container
  (the nearest with that name), with the range syntax, `and`, `or` and `not`. The host reports the size of each
  container (only those, not every element) and the styles are resolved again when it changes; until it has, a container
  query matches nothing. An `inline-size` container has no height to ask. `style()` container queries warn
- `@property --name { syntax: "<length>"; inherits: false; initial-value: 4px }` gives a custom property a value where
  nothing sets it, keeps it from inheriting, and drops (with a warning) a value its syntax does not allow. A custom
  property does not move over a `transition`
- `url()` names a file of the plugin, beside the stylesheet (`url("./dot.svg")`) or in `public/`
  (`url("/dot.svg")`): a build writes it into the plugin, and under `dev` an edit of the file shows at once. A path that
  names no file fails the build, saying where it looked
- `@font-face { font-family: Mine; src: url("./mine.ttf") }` loads a font of the plugin, with a `font-weight` and a
  `font-style` per file; `font-family: Mine` then uses the closest one. TrueType and OpenType only (`.ttf`, `.otf`):
  Swing cannot read `woff`, which warns
- `:has()` takes a descendant, child or sibling selector (`.card:has(> .title)`, `.label:has(+ input)`). `@scope (.card)` and
  `@scope (.card) to (.limit)` scope the rules inside it, with `:scope` for the root; `@scope` inside a rule and without
  a root warn
- `aspect-ratio: 16 / 9` sizes the side that has no size from the one in px; a box with neither warns
  (a feature the IDE cannot answer is a warning naming it, and matches nothing)
- Units: every length unit is written in px before a property reads it, also inside `calc()`, `min()`, `max()`, `clamp()`
  and a `var()`'s value: `in`, `cm`, `mm`, `Q`, `pt`, `pc` at 96px per inch; `em`, `ex`, `ch`, `cap`, `ic`, `lh` (and the
  root's `rem`, `rex`, `rch`, `rcap`, `ric`, `rlh`) from the font size, `em` in `font-size` being the parent's and the
  IDE's 13px font when none is set (`ex` and `ch` are half an em, `cap` 0.7, `lh` 1.2, as the font's own metrics are not
  read); `vw`, `vh`, `vi`, `vb`, `vmin`, `vmax` (and their `s`, `l`, `d` forms, all the same in an IDE) from the surface
  (tool window, dialog, page) and `cqw`, `cqh`, `cqi`, `cqb`, `cqmin`, `cqmax` from the nearest container, or the surface
  when there is none. They are resolved again when the surface, a container or the font size changes. `%` stays where a
  property reads it; `ms` and `s` are times. A `@media` length may be in px, the absolute units or `em`/`rem` (13px)
- `@supports (gap: 1em)`, `not`, `and`, `or` and `selector(...)` ask the engine once, when the sheet is read: a
  declaration it applies is supported, one it does not (`backdrop-filter`) is not and its block is skipped without a warning
- The editor and `svelte-check` read `<style>` with Svelte's plain compiler, which cannot see that `<Panel class="row">`
  is the element `.row` styles. Put the diagnostics in `svelte.config.js` (the `create` template does):

```js
import { intellijDiagnostics } from "intellij-svelte/preprocess";

const diagnostics = intellijDiagnostics();

export default {
  preprocess: [diagnostics.preprocess],
  compilerOptions: { warningFilter: diagnostics.warningFilter }
};
```

A rule that matches no instance still warns `css_unused_selector`

- Selectors: tag, `.class`, `#id`, `*`, `:root` (the root of the tool window), the states `:disabled`, `:enabled`,
  `:hover`, `:active`, `:focus`, `:focus-visible` (the same as `:focus`: an IDE shows the focus however it came),
  `:focus-within`, `:checked`, `:indeterminate`, the positions `:first-child`, `:last-child`, `:only-child`,
  `:first-of-type`, `:last-of-type`, `:only-of-type`, `:empty` (no child and no text), `:nth-child()`, `:nth-last-child()`, `:nth-of-type()` and
  `:nth-last-of-type()` (`odd`, `even`, `3`, `2n+1`; not `of S`), attribute tests (`[value]`, `[aria-selected="true"]`,
  `=`, `^=`, `$=`, `*=`, `~=`, `|=`), the pseudo-elements below, `:not()`, and the descendant (` `), child (`>`) and
  sibling (`+`, `~`) combinators; an element is restyled when its siblings change. The cascade is by `!important`,
  specificity and order, and `style="..."` wins
- `@media`: `prefers-color-scheme`, the features above, and `width` and `height` (`(width <= 600px)`, or `min-` and `max-`) of the
  tool window or page, in CSS pixels; custom properties and `var()` work and inherit
- A component with no `display` stacks its children; the host resolves `class`, `style`, theme and size changes as they
  happen, and a window that is resized re-evaluates its `@media` rules
- A declaration the host would drop (a property such as `flex-wrap`, or a value it cannot read) fails the build, naming
  the file, the selector and the property, and under `dev` the previous version stays on screen. In a dependency's
  stylesheet, and for a vendor's own property (`-webkit-...`), it is a warning. A theme's `<style>` is
  read by the theme engine instead
- Anything else (a selector such as `:visited`, an `@keyframes`) is a warning naming the file and the rule, when the
  plugin is built and when it runs, and has no effect

<!-- prettier-ignore-start -->
<!-- css-properties:start -->
| Property | Value | Effect |
| --- | --- | --- |
| `display` | block, flex, grid, none | block stacks children, flex lays them in a row or column, grid in columns, none hides |
| `flex-direction` | row, column | the direction of a flex panel |
| `flex-grow` | number | the share of the spare space the child takes |
| `flex` | number, none, auto | the grow of the shorthand |
| `gap` | px (one or two) | the space between children |
| `row-gap` | px | the space between rows |
| `column-gap` | px | the space between columns |
| `grid-template-columns` | fr, auto, repeat() | the columns of a grid, by their share of the width |
| `grid-template-rows` | fr, auto, repeat() | the rows of a grid, by their share of the height |
| `grid-template-areas` | quoted rows of names, none | names the cells of a grid; a name over several cells makes one area |
| `grid-area` | a name, auto | puts this child on the area of that name, across all its cells |
| `flex-wrap` | nowrap, wrap, wrap-reverse | lets a flex panel break its children onto more lines (reverse stacks them from the far side) |
| `flex-flow` | a direction and a wrap | flex-direction and flex-wrap in one |
| `order` | integer | lays children out by it, lowest first, then in markup order |
| `position` | static, relative, absolute | relative moves the element by its offsets; absolute takes it out of the flow and places it in its panel |
| `top`, `right`, `bottom`, `left`, `inset-inline-start`, `inset-inline-end`, `inset-block-start`, `inset-block-end` | px (may be negative), auto | the offset from that side, for a positioned element |
| `inset`, `inset-inline`, `inset-block` | px (one to four), auto | several offsets at once |
| `z-index` | integer, auto | which elements paint on top; positioned elements paint over the rest |
| `overflow`, `overflow-x`, `overflow-y` | hidden, clip | content past the edge is cut, which Swing always does |
| `align-items` | start, center, end, stretch | where children sit across a flex panel |
| `align-self` | auto, start, center, end, stretch | where this child sits across its parent's flex direction, instead of the parent's `align-items` |
| `justify-content` | start, center, end | where children pack along a flex panel with no growing child |
| `padding` | px (one to four) | the empty border inside a panel |
| `padding-top`, `padding-right`, `padding-bottom`, `padding-left`, `padding-inline-start`, `padding-inline-end`, `padding-block-start`, `padding-block-end` | px | padding on one side |
| `margin` | px (one to four) | the space around a child inside its panel |
| `margin-top`, `margin-right`, `margin-bottom`, `margin-left`, `margin-inline-start`, `margin-inline-end`, `margin-block-start`, `margin-block-end` | px | margin on one side |
| `padding-inline`, `padding-block` | px (one or two) | padding on both sides of an axis |
| `margin-inline`, `margin-block` | px (one or two) | margin on both sides of an axis |
| `inline-size`, `min-inline-size`, `max-inline-size`, `width`, `min-width`, `max-width` | px, %, auto | the preferred, minimum or maximum size |
| `block-size`, `min-block-size`, `max-block-size`, `height`, `min-height`, `max-height` | px, auto | the preferred, minimum or maximum size |
| `color` | color | the text color |
| `background-color` | color | the background, painted opaque |
| `background` | color, image, position / size, repeat, ... | the color and the picture layers in one |
| `background-image` | none, linear-gradient(), radial-gradient(), conic-gradient(), repeating-*, url() | gradients and pictures behind the element, the first on top |
| `background-size` | cover, contain, px, %, auto | the size of each picture |
| `background-position` | px, %, left, center, right, top, bottom | where each picture sits |
| `background-repeat` | repeat, repeat-x, repeat-y, no-repeat | how each picture tiles |
| `transform` | none, translate(), scale(), rotate(), skew(), matrix() | moves, sizes and turns what is painted; the layout and clicks stay where the element is |
| `translate` | none, <x> [y] | moves what is painted |
| `rotate` | none, angle | turns what is painted |
| `scale` | none, <x> [y] | grows or shrinks what is painted |
| `transform-origin` | px, %, left, center, right, top, bottom | the point a transform holds still; the center when unset |
| `filter` | none, blur(), brightness(), contrast(), drop-shadow(), grayscale(), hue-rotate(), invert(), opacity(), saturate(), sepia() | changes the picture of the element and everything in it |
| `font-weight` | normal, bold, number | bold from 600 |
| `font-size` | px | the text size |
| `font-style` | normal, italic | italic text |
| `font-family` | a family name | the first family listed |
| `font` | [italic] [weight] <size>px <family> | the style, weight, size and family in one |
| `letter-spacing` | normal, px | the space between letters |
| `line-height` | normal, number, %, px | the height of a line of text, on labels, links, buttons, check boxes and the text inputs |
| `opacity` | 0 to 1, % | fades the element and everything in it |
| `text-transform` | none, uppercase, lowercase, capitalize | the case the text of a label, a link, a button, a check box or a radio is shown in; the value stays as written |
| `content` | strings, attr(name), open-quote, close-quote, none | the generated text of a `::before` or `::after` |
| `word-spacing` | normal, px | extra space between words, on the same components as `text-transform` |
| `text-indent` | px | the space before the text of a one-line component |
| `text-shadow` | none, <x> <y> [blur] [color], ... | shadows behind the text of a label, a link, a check box or a radio |
| `box-shadow` | none, [inset] <x> <y> [blur] [spread] [color], ... | shadows around or inside the box |
| `outline` | <width> <style> <color>, none | a line around the box that takes no room |
| `outline-width` | px | the width of the outline |
| `outline-style` | none, solid, dashed, dotted | how the outline is drawn |
| `outline-color` | color | the color of the outline; the text color when unset |
| `outline-offset` | px | the space between the box and its outline |
| `text-align` | start, center, end, left, right | where one line of text sits in a label, a link, a button, a check box or a one-line input |
| `white-space` | normal, pre-wrap, pre, nowrap | pre and nowrap stop a text area wrapping its lines |
| `border` | px, solid, none, color | the width and color of the outline, as `1px solid #888` |
| `border-width` | px | the outline's width |
| `border-color` | color | the outline's color, the line of a separator |
| `border-top`, `border-block-start`, `border-right`, `border-inline-end`, `border-bottom`, `border-block-end`, `border-left`, `border-inline-start`, `border-block`, `border-inline` | <width> <style> <color>, none | the border of one side or one axis, drawn straight (no radius) |
| `border-top-width`, `border-block-start-width`, `border-right-width`, `border-inline-end-width`, `border-bottom-width`, `border-block-end-width`, `border-left-width`, `border-inline-start-width` | px | the width of one side of the border |
| `border-top-color`, `border-block-start-color`, `border-right-color`, `border-inline-end-color`, `border-bottom-color`, `border-block-end-color`, `border-left-color`, `border-inline-start-color` | color | the color of one side of the border |
| `border-radius` | px | the corner radius of the outline and the background |
| `accent-color` | color | the fill of a progress bar, the mark of a check box, the selected row of a combo box |
| `caret-color` | color | the text cursor of a text input |
| `scrollbar-color` | auto, color | the thumb and the track of the scroll bars, as `<thumb> <track>` |
| `scrollbar-width` | auto, thin, none | thin makes the scroll bars narrow, none hides them |
| `transition` | <property> <time> [easing] [delay], ..., none | moves a change of a size, margin, padding, color, font size, opacity, transform, filter or background over the time, run by the host; a reveal opens and closes by its height |
| `animation` | <name> <time> [easing] [delay] [count] [direction] [fill] | runs the `@keyframes` rule of that name, run by the host |
| `animation-name` | a `@keyframes` name, none | the name of the animation |
| `animation-duration` | time | the duration of the animation |
| `animation-delay` | time | the delay of the animation |
| `animation-timing-function` | easing | the easing of the animation |
| `animation-iteration-count` | number, infinite | the count of the animation |
| `animation-direction` | normal, reverse, alternate, alternate-reverse | the direction of the animation |
| `animation-fill-mode` | none, forwards, backwards, both | the fill of the animation |
| `container-type` | normal, size, inline-size | makes the element a container that its descendants' `@container` rules measure |
| `container-name` | names, none | names the container, for `@container name (...)` |
| `container` | name / type | the name and the type of a container in one |
| `aspect-ratio` | ratio, auto | sizes the other side from a width or a height in px (a box with neither is warned) |
| `text-decoration` | none, underline, line-through | a line under or through the text of a link, a label, a button, a check box or a text input |
| `cursor` | auto, default, pointer, text, wait, progress, not-allowed, crosshair, move, grab, grabbing, inherit | the mouse cursor over the component (auto is the cursor of its kind: an arrow, a hand over a link) |
<!-- css-properties:end -->
<!-- prettier-ignore-end -->

### Styling the components' own parts

The states and the parts of a component are CSS too, so a progress bar, a button or a text field takes the look the
rest of the page has, in light and dark (`light-dark()`) alike

```css
progress-bar {
  height: 6px;
  border-radius: 3px;
  background-color: light-dark(#e4e4e7, #3f3f46);
  accent-color: #4f8cff;
}
progress-bar[value="1"] {
  accent-color: #22c55e;
}
button {
  background-color: #4f8cff;
  color: white;
  border-radius: 6px;
  padding: 4px 12px;
}
button:hover {
  background-color: #3b78eb;
}
button:disabled {
  background-color: #9ca3af;
}
text-field {
  border: 1px solid #9ca3af;
  border-radius: 4px;
  caret-color: #4f8cff;
}
text-field:focus {
  border-color: #4f8cff;
}
text-field::placeholder {
  color: #9ca3af;
}
text-field::selection,
list::selection {
  background-color: #4f8cff;
  color: white;
}
tab:checked {
  color: #4f8cff;
}
```

- `:hover`, `:active` and `:focus` follow the pointer, a press and the keyboard focus of the component itself (the IDE
  reports them only when a rule asks); `:checked` follows `isSelected` (and the selected tab), `:indeterminate` follows
  `isIndeterminate`; `[aria-selected="true"]` is a tab its `tabs` parent has selected
- A tab's `color` and `background-color` paint its title on the tab strip; its page inherits the `color` as on the web
- Pseudo-elements: `::-webkit-progress-bar` (the track) and `::-webkit-progress-value` (the fill) on `progress-bar`
  (`::-moz-progress-bar` is the fill too), `::placeholder` on the text inputs (`search-field` too), `::selection` on the text inputs,
  `list` and `table` (the selected row); a part reads `background-color` and `border-radius` (the progress parts),
  `color`, `font-style` and `font-weight` (the placeholder), or `color` and `background-color` (the selection)
- `::before` and `::after` generate `content` (strings, `attr(name)`, `open-quote`, `close-quote`; `counter()` and
  `url()` warn). On a `panel` each is a box of its own, first or last in it, that takes the text, font, color, background,
  size, margin and border properties a `label` does; on `label`, `link`, `button`, `check-box` and `radio` the content
  joins the component's own text and is drawn as that text is, so only `content` is read there
- A property reads only on the components that have it, and a rule that names another is a warning naming the rule
- A component keeps its native look wherever nothing is set. `color` or `background-color` alone keeps the native
  outline; `border`, `border-radius` or `border: none` replaces it (the radius rounds the outline, the background
  stays square except on a `button`), and `padding` beside a native outline is a minimum

| Properties                                                                | Components                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `color`, `background-color`, `font`, `font-*`, `letter-spacing`, `cursor` | every component that shows text; the font ones and `color` inherit                                                                                                                                                                                                        |
| `border`, `border-width`, `border-color`, `border-radius`                 | `panel`, `button`, `label`, `link`, `check-box`, `switch`, `radio`, `combo-box`, `list`, `tree`, `table`, `scroll-pane`, `tabs`, `slider`, `progress-bar`, `html-pane`, `svg-image`, the text inputs and `search-field`; `border-color` is also the line of a `separator` |
| `text-align`                                                              | `label`, `link`, `button`, `check-box`, `radio`, `text-field`, `password-field`, `number-field`, `search-field`                                                                                                                                                           |
| `text-decoration`                                                         | the same, and `text-area`                                                                                                                                                                                                                                                 |
| `white-space`                                                             | `text-area`                                                                                                                                                                                                                                                               |
| `caret-color`, `::placeholder`                                            | `text-field`, `password-field`, `number-field`, `text-area`, `search-field`                                                                                                                                                                                               |
| `::selection`                                                             | the text inputs, `list`, `table`                                                                                                                                                                                                                                          |
| `accent-color`                                                            | `progress-bar`, `check-box`, `combo-box` (the highlighted row)                                                                                                                                                                                                            |
| `scrollbar-color`, `scrollbar-width`                                      | `scroll-pane`, `list`, `text-area`                                                                                                                                                                                                                                        |

The host paints or writes what Swing has no setting for:

- `opacity`, `box-shadow`, `outline` and `text-shadow` are painted by the panel the element is in, so a shadow or an
  outline shows within that panel: give it `padding` for the room. `opacity` also moves with `transition` and
  `@keyframes`
- `text-transform` and `word-spacing` change only what is shown: the value your code reads stays as written
- `line-height` sizes the box of a one-line component and every line of a `text-area`; `text-indent` adds room before
  a one-line component's text

Where Swing cannot do one on a component, it warns and says why:

- `text-transform`, `word-spacing`: not on the text inputs (the shown text is the value), nor on `list`, `tree`,
  `table`, `combo-box`, `tabs` and `html-pane`, which draw their own text. A negative `word-spacing` is refused
- `text-shadow`: on `label`, `link`, `check-box` and `radio`; a `button` or an input paints its background and text
  together, so nothing can go between them
- `text-indent`: not on a `text-area` (only the first line would need it)
- `line-height`: not on `list`, `tree`, `table`, `combo-box`, `tabs` and `html-pane`, which size their own rows
- `opacity`, `box-shadow`, `outline`: not on `tab`, `popup`, `tooltip` and `dialog` themselves (style an element inside),
  and no `opacity` on a `web-view` (set it in the page)
- `text-align` on a `text-area`: a plain text area lays every line out from the start
- `::selection` on a `tree`: the IDE's theme paints a tree's selected row

- The mouse cursor follows the component's kind (an arrow on panels and buttons, a hand on a `link`, the text cursor on the text inputs, so nothing inherits an editor's I-beam); `button { cursor: pointer }` overrides it, as on the web
- A `button` with a `background-color`, a border or a radius is painted by the host (the theme's own button look has
  none of them), with a padding of 4px and 12px when the rule gives none; `color` reads in every state

### Completion for the CSS the engine understands

WebStorm completes only the properties above, with their values (keywords, `light-dark()`, `var()`) and the pseudo-classes
the engine supports, in a `<style>` block and in `.css` files; there is nothing to turn on, the `web-types` field of
`package.json` does it. For VS Code, set `"css.customData": ["./node_modules/intellij-svelte/css-data.json"]` in
`.vscode/settings.json`. Both files are generated from the CSS registry by `bun run gen:web-types` (`--check` fails when stale).
Neither format can express a component's tag name as a selector, the parts and states of one tag, or the properties one
tag reads. `examples/css-completion` is the companion plugin for that: it completes the tags (`progress-bar`, `button`...),
the pseudo-elements and pseudo-classes of the tag being written (`::-webkit-progress-value`, `:indeterminate`...) and the
properties that tag reads with their values, explains a property or a value on hover, and flags a property or a value the
engine does not support with the build's own message and a quick fix that removes it. Everything is read from the registry
through `intellij-svelte/css`. To install it, run `node dist/cli/main.js build --root examples/css-completion --ide "<IDE folder>"`, then in the
IDE open Settings, Plugins, the gear, Install Plugin from Disk, and pick the zip from
`.intellij-svelte/host/build/distributions`.

## Web APIs

What a browser has, backed by the IDE, as globals or from `intellij-svelte/web-apis`

| API                                                | In the IDE                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| `new Notification(title, { body, actions, type })` | A balloon; `onclick` hears an action, `onclose` its end                      |
| `localStorage`, `sessionStorage`, `projectStorage` | The IDE's property store, per IDE, per run, per project                      |
| `storage.local` / `sync` / `session` / `project`   | `chrome.storage`: JSON values with `onChanged`; `sync` follows Settings Sync |
| `navigator.credentials`, `PasswordCredential`      | The IDE's password store; `credentials.delete(id)` forgets one               |
| `alarms`                                           | `chrome.alarms`; kept with the project, silent while it is closed            |
| `navigator.clipboard.readText()` / `writeText()`   | The clipboard                                                                |
| `matchMedia("(prefers-color-scheme: dark)")`       | The IDE theme, with `change` events                                          |
| `alert`, `confirm`, `prompt`                       | Modal dialogs; each returns a promise                                        |
| `commands`, `action`, `contextMenus`               | As in `chrome.*`, over the IDE's actions and menus                           |
| `bookmarks`                                        | `chrome.bookmarks`: folders are bookmark groups, URLs are `file:`            |
| `history`, `sessions`, `topSites`                  | Recent files, closed editor files, recent projects                           |
| `sidePanel`                                        | `chrome.sidePanel` over tool windows, by `id`; `close` too                   |
| `omnibox`                                          | Suggestions in your `<name>.search.ts` tab of Search Everywhere              |
| `search.query`                                     | Search Everywhere or Find in Files, with the text filled in                  |
| `identity`                                         | `launchWebAuthFlow` over the browser and a loopback redirect                 |

Bookmarks differ from Chrome where the IDE does: groups don't nest or move, a URL takes a line as `#L12`, a new URL or folder
gives a bookmark a new `id`, and `mnemonic` and `isDefault` are IntelliJ's own. The IDE keeps no dates or visit counts

Where these differ from Chrome: the redirect URL is `http://127.0.0.1:52871/<path>` (register it with the provider) and
`launchWebAuthFlow` is always `interactive: true`; `omnibox` has no address-bar keyword, and `onInputEntered` gets only
the text

Data, network and system APIs, as globals or from `intellij-svelte/web-apis`:

| API                                                | Behind it                                                    |
| -------------------------------------------------- | ------------------------------------------------------------ |
| `indexedDB`                                        | SQLite files in the plugin's folder of the IDE's system data |
| `caches`                                           | The same folder                                              |
| `navigator.storage` (`storageManager`)             | `estimate`, and `getDirectory` for a private folder          |
| `FileReader`                                       | Node's `Blob`                                                |
| `Worker`                                           | `worker_threads`; the script is a `file:` URL of a module    |
| `fetch`, `EventSource`                             | Node's, through the HTTP proxy of the IDE's settings         |
| `navigator.onLine`, `online` and `offline` events  | The machine's network interfaces                             |
| `navigator.getBattery()`, `navigator.deviceMemory` | The system's battery and memory                              |
| `navigator.wakeLock`                               | The system's own tool, for as long as the lock is held       |
| `navigator.setAppBadge()`, `clearAppBadge()`       | Text on the IDE's icon, where the system draws it            |
| `getScreenDetails()`                               | The screens as the IDE sees them, read when asked            |

A replaced module or a stopped plugin closes its databases (rolling back open transactions), workers, streams and
locks. `indexedDB` values are cloned with `v8.serialize` (no `Blob`) and its transactions run one at a time; proxy
scripts, SOCKS proxies and a Node without `http.setGlobalProxyFromEnv` connect directly

Media uses the standard names, from `intellij-svelte/web-apis` or the globals:

| API                                           | Behind it                                                                               |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| `navigator.mediaDevices`                      | Microphones, speakers, `devicechange`, screen and IDE window sharing                    |
| `intellij-svelte/web-apis/gpu`                | WebGPU: compute, rendering and `Canvas.getContext("webgpu")`                            |
| `offscreen`, `runtime.sendMessage`            | A hidden page of `public/` with canvas, camera, WebCodecs, Web Audio                    |
| `documentPictureInPicture`                    | An always-on-top window showing a page of `public/`                                     |
| `printing`                                    | `getPrinters`, `submitJob` (after the user agrees)                                      |
| `MediaStreamTrackProcessor`, `MediaRecorder`  | Microphone audio as PCM chunks or WAV; a camera as `VideoFrame`s or a Motion JPEG AVI   |
| `ImageCapture`                                | A PNG of the shared screen, window or camera, when asked; `grabFrame()` of a camera     |
| `speechSynthesis`, `SpeechSynthesisUtterance` | The system's voices (SAPI, `say`, Speech Dispatcher)                                    |
| `bluetooth` (`web-apis/devices`)              | Bluetooth LE: `requestDevice`, GATT services, read, write, notifications (Windows only) |

A plugin opens a camera with `enableCameras()` of `intellij-svelte/web-apis/devices` and `getUserMedia({ video })`, after the
user agrees (Windows only so far; elsewhere `<WebView allow="camera">` lets its page call `getUserMedia`). `MediaRecorder`
writes a camera as a Motion JPEG AVI without sound, delivered at `stop()`; a screen share cannot be recorded.
There is no system audio, other programs' windows or speech recognition. `intellij-svelte/audio` plays
PCM through the host's speakers (`AudioPlayer`, with `setSinkId`, and `AudioOutput`); see [API.md](API.md#audio)

## IDE APIs

What an IDE has and a browser does not, from `intellij-svelte/ide`; each area is detailed in [API.md](API.md)

| Area                   | Calls                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Editor and project     | `openFile`, `readEditor`, `replaceSelection`, `readProjectInfo`, `isProjectActive`                                      |
| Documents              | `readDocument`, `applyEdits`, `scrollTo`, `onDocumentChanged`, `onEditorClosed`                                         |
| Decorations and embeds | `addHighlighters`, `mountEmbed`                                                                                         |
| Settings               | `defineSettings` (from `intellij-svelte/settings`)                                                                      |
| Progress, status bar   | `withProgress({ title }, async progress => { progress.report({ value }) })`, `setStatusBarMessage`, `showHint`          |
| Providers, lifecycle   | `refreshProviders(kind?)`, `addEventListener("pagehide", listener)` (from `intellij-svelte/web-apis`)                   |
| Workspace              | `readThemeColors`, `resolveReferences`, `sendKeys`                                                                      |
| Icons and images       | `readIcon({ name, size })`, `readImage({ source, width, height })`: a PNG or SVG of any icon, for inlays and completion |
| Static files           | `runtime.getURL("page/index.html")`: the `file:` URL of a file of `<project>/public/`                                   |

Everything a call makes in the IDE (highlighters, embeds, listeners) is removed when the plugin stops, so a re-run under
`dev` starts clean

### Projects, commits, builds and licenses

- `<name>.projecttemplate.svelte` and `<name>.filetemplate.svelte`: the component is the step, with `values` to bind
  to; `generate({ values, directory })` returns `{ "relative/path": "text" }`. The project step runs before the project
  exists, so its app is the IDE's default project's: `background` does not run there, and project APIs have no project
- `<name>.checkin.ts`: `beforeCheckin({ message, files })` returns why a commit should wait, or nothing
- `<name>.buildtool.ts`: a change of one of `settingsFiles` offers "Load changes", which runs `reload`
- Paid plugins: set `declarative.productDescriptor`, then check the license

```ts
import { license, LicenseState } from "intellij-svelte/ide";

const { state } = await license.check();
if (state === LicenseState.UNLICENSED) {
  await license.requestRegistration("Sync needs a license");
}
```

Each applies live under `dev`

### A version control

A folder that holds `rootMarker` is a repository. What `changes` returns shows in the Commit tool window, and
`contentBefore` is the base of its diffs and of the gutter markers (`examples/vcs-mini` is a whole one)

```ts
// entrypoints/snapshots.vcs.ts
export const vcs = defineVcs({
  name: "Snapshots",
  rootMarker: ".snapshots",
  changes: root => compare(root), // [{ path, status: "added" | "modified" | "deleted" | "moved", previousPath? }]
  contentBefore: (path, root) => readSnapshot({ path, root }), // null for a file it does not track
  commit: (changes, message) => save({ changes, message })
});
```

`update(root)` adds Update Project and `history(path, root)` adds Show History. What a function throws is shown as the
IDE's version control error. `refreshProviders("vcs")` has the IDE ask again after the repository changed outside it

## Run configurations

`<name>.run.ts` adds a type to Run/Debug Configurations. Only `run` is required: it names the program, and its
output shows in the Run tool window

```ts
export const runConfiguration = defineRunConfiguration({
  options: z.object({ script: z.string().default("dev") }),
  editor: ScriptEditor,
  run: ({ options }) => ({ command: "npm", args: ["run", options.script] }),
  producer: { filePatterns: ["package.json"], produce: () => ({ name: "dev" }) }
});
```

- `options` are saved with each configuration; every one needs a default
- `editor` is a Svelte component with `let { options }: RunEditorProps<Options> = $props()`; bind fields to
  `$options.script`
- `validate(options)` returns why a configuration cannot run
- Under `dev`, adding, editing and removing a `.run.ts` file applies live

### Debugging

Add `debug` and the Debug button, breakpoints, stepping, frames, variables and "Evaluate Expression" work. The
framework speaks the [Debug Adapter Protocol](https://microsoft.github.io/debug-adapter-protocol/), so name your
language's adapter instead of writing a debugger

```ts
debug: {
  filePatterns: ["*.py"],
  start: ({ options }) => ({
    adapter: { command: "python", args: ["-m", "debugpy.adapter"] },
    arguments: { program: options.program }
  })
}
```

- `filePatterns` are the files that take breakpoints
- `adapter` is `{ command, args }` for a process on stdin and stdout, or `{ port }` for one already listening
- `request: "attach"` joins a running program; `launch` is the default
- Conditions go to the adapter; a breakpoint that only logs is a log point
- Not supported: adapters that ask the client to open child sessions or a terminal (`startDebugging`,
  `runInTerminal`), data and function breakpoints, setting a variable's value
- Under `dev`, adding, editing and removing `debug` applies live; a session already running keeps its adapter

See `examples/runner-mini`, whose `public/steps-adapter.mjs` debugs a toy language

## Language features

The language and editor kinds are **providers** (diagnostics, inlays, completion, hover, references, intentions,
folding, line markers and editor banners): each names the files it covers with `filePatterns` and answers for one file at a
time, from its text alone

```ts
// entrypoints/todo.diagnostics.ts
import { defineDiagnostics } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

export const diagnostics = defineDiagnostics({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /TODO/ }).map(({ start, end }) => ({ start, end, message: "A todo is left" }))
});
```

`<name>.typing.ts` (`defineTypingRules(...)`): `autoClosingPairs`, `replacements` and `onEnterRules` run inside the IDE,
so a keystroke never waits for Node. `onTyped(event, signal)` runs afterwards and returns text edits; they are dropped
when the document changed meanwhile, and `signal` aborts at the next keystroke.

An icon provider (`defineIconProvider(...)`) is never waited for: the IDE paints its own icon until `run` answers, then
keeps the answer until the file is saved or `refreshProviders("icons")` is called. A completion item may say its
`priority`: higher rows come first.

`<name>.inline-completion.ts` (`defineInlineCompletion(...)`) shows ghost text: `run(request, signal)` returns the text,
nothing, or an async iterable of its pieces. It is asked once typing pauses for `debounceMs` (150 unless it says), and
`signal` aborts when the user types on or dismisses the suggestion, so hand it to `fetch`

`<name>.previews.ts` (`defineEditorPreviews(...)`) draws inside the editor: a picture, a colour square or characters
beside a range, a styled range (background, gutter icon, error stripe mark) and a hover. `find` answers for a document;
redrawing as the user types, after `onDidChange`, and on a hot swap is done for you, and `onPreviews` hands over a
controller to turn them off, clear or refresh them ([API.md](API.md#previews-inside-the-editor))

`<name>.folding.ts` (`defineFolding(...)`) gives ranges to fold, `<name>.markers.ts` (`defineMarkers(...)`) gutter
icons with where a click leads, and `<name>.banner.ts` (`defineBanner(...)`) a message with actions above the editor

The IDE never waits for a provider on the UI thread, and a provider that fails is reported once in the log
Under `dev`, a provider added, edited or removed applies at once, in the same Node process
The options of each kind, what `run` gets and returns, and what references can and cannot do are in [API.md](API.md#language-features)

An index (`<name>.index.ts`) keeps every match of its patterns under the text of the `key` group, so
`queryIndex("<name>", key)` answers with `{ key, path, start, end }` without opening a file. The patterns run in the
IDE as it indexes, so the build rewrites them for Java and refuses what Java reads differently (backreferences, a
lookbehind with no longest length, escaped letters).

A tree decorator (`<name>.tree.ts`) answers `{ badge, color, tooltip, icon, isHidden }` for a file or folder of the
project view. The IDE draws without waiting and redraws as answers arrive; a file is asked about again once its
content changes, and `refreshProviders("tree")` asks about all of them.

`children(node)` puts nodes under a file or folder: `{ label, children }` groups, `{ path }` is that file or folder
(moved into the group when it stood beside it), `{ label, path }` is a node of your own that opens the file. Labels
are unique among the nodes beside each other. A folder is asked again as files are added, removed or renamed in it.

An injection (`<name>.injection.ts`) gives the text of its pattern's `code` group another language, where that text
stands inside a string or comment of the file. The pattern runs in the IDE, rewritten for Java as an index's is.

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

`createFakeIde({ toolWindows, actions, documents })` is the whole IDE: see [API.md](API.md#testing)

## Declarative contributions

What a plugin says with no code goes in the config, typed from the IDE's own metadata (the editor lists the extension
points and their attributes, and the build checks them)

```ts
export const config = defineConfig({
  manifest: { ... },
  resources: ["themes"],
  declarative: {
    extensions: { "com.intellij.themeProvider": [{ id: "com.example.dusk", path: "/themes/dusk.theme.json" }] },
    depends: ["com.intellij.modules.json"] // a plugin id, or { plugin, isOptional, extensions } for more
  }
});
```

The keys (`resources`, `declarative.*`) are in [API.md](API.md#declarative-contributions)
The types are generated by `bun run gen:manifest --ide <IDE folder>` in this package; a plugin's build never runs it

## Languages without code

A language is data in the config; `{ id, fileExtensions }` alone is a whole one, and a TextMate grammar or a language
server adds highlighting and intelligence

```ts
languages: [{ id: "Toy", fileExtensions: ["toy"], lineComment: "#", textMateGrammar: "syntaxes/toy.tmLanguage.json" }];
```

All keys are in [API.md](API.md#languages-without-code); `examples/language-data` is a language, a theme, a live
template and a keymap with no code

### A language with its own parser

`grammar` gives a language a lexer, a parser and a PSI syntax tree, in place of `textMateGrammar`: highlighting,
syntax errors, folding, the structure view and brace matching, all run by the IDE itself, so typing never waits for
Node. The words are tree-sitter's; `examples/language-grammar` is a whole small language

```ts
import { choice, cut, defineGrammar, repeat, seq, TokenColor } from "intellij-svelte/grammar";

export const toy = defineGrammar({
  tokens: {
    space: { pattern: /\s+/, isSkipped: true },
    comment: { pattern: /#.*/, isSkipped: true, color: TokenColor.LINE_COMMENT },
    number: { pattern: /\d+/, color: TokenColor.NUMBER },
    name: /[a-z]+/
  },
  rules: {
    file: ref => repeat(ref.statement),
    statement: ref => seq("let", cut, ref.name, "=", ref.value, ";"),
    value: ref => choice(ref.number, ref.name)
  },
  hidden: ["value"]
});
// intellij-svelte.config.ts: languages: [{ id: "Toy", fileExtensions: ["toy"], grammar: toy }]
```

- Tokens are regular expressions: the longest match wins, then a literal of the rules, then the order written. A lazy
  quantifier ends the token at its first end; anchors, `\b`, lookarounds and back references are refused
- Rules: a string is a literal, `seq`, `choice` (the first that matches wins), `repeat`, `repeat1`, `optional`,
  `operators` for binary operators by precedence. Left recursion is refused at build time
- `cut` commits: after it a missing part is an error on this node rather than a reason to try something else, and a
  `repeat` of rules inside skips what starts none of them. The first rule recovers this way without it
- Every rule but the first makes a node, unless `hidden` lists it; `folds` and `structure` name rules
- The providers (`<name>.completion.ts` and the rest) receive text; `readSyntaxTree(path)` of `intellij-svelte/ide`
  gives them the IDE's tree of it
- `dev` applies every edit live and parses open files again

#### Names, formatting, quotes and colors

More of the same data, each optional; `dev` applies an edit of any of it live

```ts
defineGrammar({
  // tokens, rules ...
  declarations: { function: "name", let: "name" },
  references: { call: "name", variable: "name" },
  scopes: ["function", "block"],
  exports: ["function"],
  format: { indent: ["block"], spaceAround: ["=", "+"], noSpaceBefore: [",", ";"] },
  quotes: ['"'],
  sample: `let area = 2;`
});
```

- Every declaration has Safe Delete and renaming in place
- Every `grammar` language has a page under Editor | Code Style: tabs, indents and the right margin
- `declarations` and `references` name a rule and the token of its node that is the name: Go to Declaration, Rename,
  Find Usages and completion of names. A rule that declares or uses a name needs a node of its own, so write
  `variable: ref => seq(ref.name)` rather than using `ref.name` bare
- A name is seen in the innermost rule of `scopes` around it, or the whole file; declarations of `exports` at the
  top of a file are seen from every file of the language (found through the IDE's word index; there are no stubs)
- `format` is Reformat Code and the indent of Enter: `indent` rules, and `spaceAround`, `spaceBefore`, `spaceAfter`,
  `noSpaceBefore`, `noSpaceAfter` tokens (literals or token names). What it does not list stays as written
- `quotes` are typed in pairs; every `grammar` language has a color settings page, showing `sample`

## An API for other plugins

`<name>.point.ts` declares an extension point other plugins implement, and the build writes its interface,
`<your plugin id>.<Name>` (here `com.example.greetings.Greeter`)

```ts
export const point = defineExtensionPoint({
  name: "greeter",
  methods: { greet: { parameters: [{ name: "name", type: PointType.STRING }], returns: PointType.STRING } }
});

// Anywhere in your plugin
const greeters = await point.extensions();
const greetings = await Promise.all(greeters.map(greeter => greeter.greet("Ada")));
```

The other plugin compiles against your plugin's zip and says in its `plugin.xml`

```xml
<depends>com.example.greetings</depends>
<extensions defaultExtensionNs="com.example.greetings">
  <greeter implementation="com.other.PirateGreeter"/>
</extensions>
```

Its `<depends>` is what lets its classes see your interface. Methods run in the IDE on a background thread; pass
`bridge.on(greeter, "readAction")` on when one needs a read action. `area: ExtensionPointArea.PROJECT` keeps a set of
implementations per project. Under `dev`, a point added, changed, renamed or removed applies live; changing its methods
gives the interface a new class, so plugins compiled against the old one must be built again

## Any extension point

`defineExtension(point, methods)` implements an extension point of the IDE in TypeScript: the point's name and its methods
are typed from the IDE's own metadata, and the build writes the Kotlin class the IDE loads, which forwards each call to
the method; a method with no parameters may be a plain value that the build writes into the class

```ts
// entrypoints/clock.extension.ts
export const extension = defineExtension("com.intellij.statusBarWidgetFactory", {
  getId: "my.clock",
  getDisplayName: "Clock",
  widgetText: project => `${project.name} ${new Date().toLocaleTimeString()}`
});
```

The points that work, how each method waits for the app and what cannot be done are in
[API.md](API.md#extension-shims); `examples/extensions-mini` is a startup activity, a status bar widget, a commit check,
and points of the bundled JavaScript and Markdown plugins. A point of any bundled plugin works the same way: the build
depends on that plugin optionally and compiles against it

## Any IDE class

`intellij-svelte/bridge` calls any class of the IDE from TypeScript, and `intellij-svelte/bridge/types` types a curated
part of the platform (projects, editors, files, PSI, actions, tool windows, the message bus) from the IDE's own metadata

```ts
import { bridge, currentProject } from "intellij-svelte/bridge";
import { FileEditorManager, FileEditorManagerListener } from "intellij-svelte/bridge/types";

const project = await currentProject();
const manager = await FileEditorManager.getInstance(project);
const files = await manager.getOpenFiles(); // VirtualFile handles: their methods are calls too
// one round trip for a chain of calls, and only what is returned comes back
const [name, selected] = await bridge.batch(b => [
  b.of(project).getName(),
  b(FileEditorManager).getInstance(project).getSelectedFiles()
]);
// hear the IDE's own listeners (arguments arrive as handles; return values of listener methods are false, 0 or null)
const stop = await bridge.subscribe(FileEditorManagerListener.TOPIC, { fileOpened: (_source, file) => {} });
```

What is safe, in short: a call runs where it belongs (a background thread, unless the platform's own annotations or `thread`
say `edt`, `readAction` or `writeCommand`) and never blocks the UI thread on the app; the app is only ever called back
asynchronously; `@ApiStatus.Internal` and `OverrideOnly` members are refused unless `bridge: { allowInternal: true }`; a
handle lets go of its Java object when it is garbage collected or on `bridge.release`. Everything is in
[API.md](API.md#the-reflective-bridge); `examples/bridge-mini` lists the content roots and hears every file opened

## Java and Kotlin libraries

`java` in the config adds code the IDE does not have: Maven libraries, jar files and your own `.java` and `.kt` sources.
It is packed into the plugin zip and called through the same bridge. A plugin without it builds as before

```ts
java: {
  dependencies: ["org.apache.commons:commons-text:1.15.0"], // exact versions only
  jars: ["lib/acme.jar"],
  sources: "java", // a folder of your own .java and .kt files
  repositories: ["https://maven.example.com/releases"] // beyond Maven Central
}
```

```ts
// `prepare`, `dev` and `build` write the typings: a wrong class or method fails the type check
import { Counter, WordUtils } from "@/.intellij-svelte/java/index.ts";

const counter = await Counter.new();
await counter.next();
await WordUtils.swapCase("text");
```

- Typings cover the public classes of your sources, your jars and the libraries named in `dependencies`, not what those
  bring along. Enums cross as names. A Kotlin `object` needs `@JvmStatic` on what TypeScript calls
- The Kotlin standard library and coroutines are the IDE's own, and are left out of what a dependency brings
- The code is reached through the bridge only: `plugin.xml` cannot name one of these classes
- In `dev`, adding, upgrading or removing a library and editing a source apply at the next call, with no plugin reload:
  the jars load from a class loader of their own, replaced whole. Static state starts over, and an object made before
  the edit keeps its old class (make it again). Code that does not compile or resolve is printed, and the IDE keeps
  the previous one

`examples/java-mini` calls a Maven library, a Kotlin object and a Java class

## Dev server

`intellij-svelte dev` installs the plugin into your own IDE (the one `--ide` picks) and runs it from source on
`svelte-hot`, the Rust dev server: an edited `.svelte` file is swapped in place by Svelte's hot update, and an edit to
any other module runs the entry again, which replaces only the parts of the running plugin that changed, so what is
open stays open. A request the IDE sends while an edit is being applied waits for the new code. `dev`
never restarts your IDE: one that does not show the plugin yet loads it at its next start

- `--sandbox` runs the plugin in the [test IDE](#the-test-ide) instead; `--open <project folder>`, which needs it, picks
  the project it opens
- `--attach <plugins folder>` installs into that folder instead of the one found from the IDE's `product-info.json`
- `--no-hot-fields` leaves the host's classes as built
- The binary comes with the platform package, else is built with `cargo build --release`; `INTELLIJ_SVELTE_HOT` names one
  built elsewhere
- Of the config's `vite`, only `resolve.alias` exists: any other option is an error. Imports support `?raw` and `?url`
  (a file path); Vite's other import queries, and alias patterns, `base` or an object `query` in `import.meta.glob`,
  are not supported ([PROTOCOL.md](tooling/PROTOCOL.md#differences-from-vite))
- The loop that watches and rebuilds is a native program too (`host-hot`, under its supervisor `intellij-dev`; each is
  built the same way when missing, or named by `INTELLIJ_SVELTE_HOST_HOT` and `INTELLIJ_SVELTE_SUPERVISOR`); Node runs
  only briefly, to prepare the host project
- In a linked framework, an edit of the dev crates builds and swaps in `intellij-dev`, `host-hot`, `svelte-hot` and
  `web-hot` while `dev` runs; a rebuilt compiler (`src/dev/native/compiler/`) applies at the next
  compile. The rest of `src/dev/native`, apart from the engine in `engine/`, holds the link to the IDE and applies when `dev` starts again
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
`--no-hot-fields` turns this off ([PROTOCOL.md](tooling/PROTOCOL.md#fields-of-a-running-class))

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

| Command                         | What it does                                      |
| ------------------------------- | ------------------------------------------------- |
| `intellij-svelte create <name>` | A new plugin in `./<name>`                        |
| `intellij-svelte dev`           | The plugin in your IDE, updating as you edit      |
| `intellij-svelte build`         | The plugin zip                                    |
| `intellij-svelte prepare`       | Only the generated host project and the bundle    |
| `intellij-svelte metadata`      | The IDE's extension points and types, as a census |
| `intellij-svelte sign`          | The built zip, signed                             |
| `intellij-svelte publish`       | The zip on JetBrains Marketplace                  |

`--root <folder>` picks the plugin folder (the current one by default) and `--ide <IDE folder>` the IDE
`dev --sandbox --open <project folder>` opens that project in a sandbox, for a plugin that works on other projects' files

## Publishing

```sh
intellij-svelte build
intellij-svelte publish --dry-run   # checks everything, says what would happen, sends nothing
intellij-svelte publish             # signs when the signing variables are set, then uploads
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

export const config = defineConfig({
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

## Web view pages

A plugin whose `<WebView>` shows pages of its own can serve them with hot swapping while it develops. `servePages` from
`intellij-svelte/pages` runs `web-hot` (Rust, prebuilt in a release, else built with cargo; `INTELLIJ_SVELTE_WEB_HOT` names one built
elsewhere), which never reloads an open page; what it serves and supports is in
[PROTOCOL.md](tooling/PROTOCOL.md#web-hot-browser-pages)

```ts
import { servePages } from "intellij-svelte/pages";

const server = await servePages({ root: ".", pages: "webview", port: 5199 });
```

## Drawing on a canvas

`Canvas` is the web's 2D canvas painted by the IDE's Java2D: no browser, so it works in Android Studio too.
`examples/canvas-mini` draws, animates and takes the pointer

```svelte
<Canvas label="Load" width={200} height={40} draw={({ context }) => context.fillRect(0, 0, load * 200, 40)} />
```

- `draw` repaints when the state it reads changes and after an edit under `dev`; `isAnimating` runs it every frame
- With `bind:this`, `getContext("2d")` gives the context; `requestAnimationFrame` comes from the same import
- The calls of one tick leave as one batch. Sizes are CSS pixels; the picture is as sharp as the screen
- `measureText` and `getImageData` return promises: the IDE has the fonts and the pixels. `isPointInPath`,
  `isPointInStroke` and `getTransform` answer at once, as on the web
- Paths: `Path2D` (SVG path data too), `arcTo`, `roundRect` with a radius per corner. Paints: linear, radial and conic
  gradients, `createPattern`. Effects: shadows and the CSS `filter` functions (`url()` aside), blurred off the UI thread
- `drawImage` takes an `ImageBitmap`, another `Canvas` or a context's `canvas`
- Not there: `drawFocusIfNeeded`, `OffscreenCanvas`, composite operations beyond the Porter-Duff ones, and `url()`
  filters. A radial gradient is drawn around its second circle
- `getContext` answers `null` for any other kind; WebGPU is meant to plug into the same element

## 3D with WebGPU

`intellij-svelte/web-apis/gpu` is the web's `navigator.gpu` over your GPU, with the standard types, and every
`Canvas` then answers `getContext("webgpu")`. No browser is involved. `examples/gpu-mini` draws a turning triangle:

```ts
import { requestAnimationFrame } from "intellij-svelte/components";
import { gpu } from "intellij-svelte/web-apis/gpu";

const device = await (await gpu.requestAdapter())?.requestDevice();
const context = canvas.getContext("webgpu"); // canvas is the <Canvas>'s `bind:this`
context?.configure({ device, format: gpu.getPreferredCanvasFormat() });
```

- Only a plugin that imports it ships the addon (about 2 MB in the zip for each platform)
- Devices, canvases and frame loops end with the plugin and with the code an edit replaces under `dev`
- Frames reach the IDE through a temporary file, not the wire. The next one is written once the IDE has the last
- The picture is `canvas.width` by `canvas.height` pixels; it is not scaled up for a dense screen by itself
- For three.js call `installWebGpuGlobals()` first, then give `WebGPURenderer` the `context.canvas`
- Render bundles (`createRenderBundleEncoder`, `executeBundles`) and query sets (`createQuerySet`, occlusion, and
  timestamps on a device that asked for `timestamp-query`, in nanoseconds, with `resolveQuerySet`) work as on the web
- `queue.copyExternalImageToTexture` takes an `ImageBitmap` (PNG, JPEG, GIF) or an `ImageData`, with `flipY`,
  `premultipliedAlpha` and the formats the web lists; the `display-p3` color space throws `NotSupportedError`
- Not there: `importExternalTexture`. The web takes only a video element or a `VideoFrame`, and a plugin has neither;
  wgpu's external textures also exist only on its DirectX 12 and Metal backends, and its Vulkan backend (the default
  here on Windows and Linux) has none

## Extending

An **area** is one capability (notifications, the editor); a **kind** is one sort of entrypoint file. Each aggregator
lists every area once, and `src/protocol/*.test.ts` fails when one is missing or when the Kotlin names drift

`bun run scaffold area <group>/<name>` and `bun run scaffold kind <group>/<name>` write the files and the aggregator
lines below, and print what is left. A group whose files all sit in subfolders (`src/ide/editor`, `src/protocol/areas/web`) takes
`--group <subfolder>`, and the error names the folders it can be

- Area, contract: `src/protocol/areas/<group>/<area>.ts` exports `<Area>MessageType`, its zod schemas,
  `<Area>ProtocolMap` and `<AREA>_SCHEMAS`; add one line each to `names/message-type.ts`, `protocol-map.ts` and `schemas/schemas.ts`
- Area, Node: the API calls `ideLink().sendMessage(...)`; what it makes in the IDE and must undo is passed to
  `holdUntilStop` (`src/ide/session.ts`); to hear the host, export a `PluginFeature` (`src/app/feature.ts`) and have a
  kind list it, or pass it in `runPlugin({ features })`
- Area, host: `fun <area>Handlers(context: IdeContext)` in `host/.../<area>/`, one line in `ide/IdeHandlers.kt` (a widget:
  one line in `ui/widgets/WidgetFactory.kt`); message names are generated (`bun run gen:wire`), payload keys go in `wire/Field.kt`;
  what must go when the app ends is handed to `SessionResources.onEnd`
- Kind: `src/pipeline/kinds/<group>/<kind>.ts` exports an `EntrypointKindDefinition` (file pattern, export, options schema,
  `plan`, and what it adds to `plugin.xml`, the entry module and `intellij-svelte.properties`); add one line to `KINDS`
  in `src/pipeline/kinds/kinds.ts`, and its `define*` helper to `src/entrypoints`; a kind that needs a file in the host
  project returns it from `hostFiles`
- Extension shim: a point works when the generator can write its class (`bun run gen:extensions` types it, `bun run test:extensions`
  compiles a sample of the IDE's points); an object of the IDE that TypeScript cannot make gets an adapter in
  `tooling/crates/toolchain/src/extensions/shape/adapters.rs` and a host class in `host/.../shims/curated/`; how a method waits is one row of
  `tooling/crates/toolchain/src/extensions/policy/table.rs`
- A change to a message's shape bumps `PROTOCOL_VERSION` in `src/protocol/names/message-type.ts` (the Kotlin side is generated by `bun run gen:wire`)
  (a test compares them); a mismatch shows an error naming both versions

## Developing this package

```sh
bun install
bun run build && bun run test
bun run lint                                   # also ktlint and detekt for host/ and tooling/metadata
bun run example todo
bun run verify:examples                        # every example's zip, built and verified in parallel
bun run verify:examples --changed              # only the examples that the changes since main can affect
```

Working on the repository needs [Rust](https://rustup.rs). A Node addon is rebuilt when its sources or data
change, also under a running `dev`; a dev server only when it is missing, so after editing one run
`cargo build --release` at the root

## Releasing

1. Set `version` in `package.json`, commit and push; the `native-addons` workflow builds every platform
2. `bun run release:prebuilt` fetches what it built of that commit (needs the GitHub CLI)
3. `bun run release:pack` writes every tarball into `release/`
4. `npm publish` each tarball, the six platform packages before `intellij-svelte`

`native/crates/` holds the Rust a plugin runs (the CSS engine is `style-engine`), `tooling/` the build and dev tools (`tooling/metadata/` reads the IDE's metadata), `host/` is the Kotlin host, and `src/protocol` is the contract both sides follow
