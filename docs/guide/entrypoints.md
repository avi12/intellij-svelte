# Entrypoints and components

What a plugin adds to the IDE, and the components it draws with

## Entrypoints

A plugin is the files in `entrypoints/`, like WXT; every one is optional, and the build writes `plugin.xml` from them

| File                            | What it is                                                                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<name>.toolwindow.svelte`      | A tool window: `export const toolWindow = defineToolWindow({ title, anchor, icon })` in its module script                                                            |
| `<name>.action.ts`              | An action: `export const action = defineAction({ text, shortcut, run() {} })`                                                                                        |
| `<name>.toolbar.svelte`         | A widget in the IDE's top bar: `export const toolbar = defineToolbarWidget({ placement, text })` in its module script; the component is the widget                   |
| `<name>.settings.svelte`        | A page of the Settings dialog; `export const settingsPage = defineSettingsPage({ title, parent })` is optional                                                       |
| `<name>.editor.svelte`          | An editor tab: `defineEditor({ title, filePatterns, placement })`; the component gets the `document` prop                                                            |
| `background.ts`                 | Runs when a project opens: `export const background = defineBackground(() => {})`                                                                                    |
| `error-reporter.ts`             | The IDE's Report button for errors of this plugin: `defineErrorReporter({ submit })`                                                                                 |
| `uri-handler.ts`                | The plugin's `jetbrains://<ide>/<plugin id>/...` links, each as a `URL`: `defineUriHandler({ run(url) {} })`                                                         |
| `<name>.language-model-tool.ts` | A tool the IDE's MCP server offers agents, input typed by one zod schema: `defineLanguageModelTool({ description, inputSchema, run })`                               |
| `<name>.diagnostics.ts`         | Problems underlined in the editor, with fixes: `defineDiagnostics({ filePatterns, run })`                                                                            |
| `<name>.highlighting.ts`        | Semantic highlighting in colour-scheme styles: `defineHighlighting({ filePatterns, styles, run })`                                                                   |
| `<name>.inlays.ts`              | Small pictures inside a line: `defineInlays({ filePatterns, run })`                                                                                                  |
| `<name>.completion.ts`          | Suggestions at the caret: `defineCompletion({ filePatterns, run })`; `enrich: true` decorates the IDE's own row of that name                                         |
| `<name>.typing.ts`              | What the editor does as you type: `defineTypingRules({ filePatterns, autoClosingPairs, replacements, onEnterRules, onTyped })`                                       |
| `<name>.editor-actions.ts`      | Extend Selection, Move Statement, Join Lines, Smart Enter, Paste: `defineEditorActions({ filePatterns, statements, paste })`                                         |
| `<name>.inline-completion.ts`   | Grey ghost text taken with Tab, whole or streamed: `defineInlineCompletion({ filePatterns, run })`                                                                   |
| `<name>.hover.ts`               | Documentation under the pointer: `defineHover({ filePatterns, run })`                                                                                                |
| `<name>.intentions.ts`          | Alt+Enter actions at the caret (edits in any files, caret, command): `defineIntentions({ filePatterns, run })`                                                       |
| `<name>.references.ts`          | Links to files and places: `defineReferences({ filePatterns, run })`                                                                                                 |
| `<name>.spelling.ts`            | Words the spellchecker accepts, and where it looks: `defineSpelling({ words, filePatterns, run })`                                                                   |
| `<name>.json-schema.ts`         | A JSON Schema the IDE validates, completes and documents matching JSON files with: `defineJsonSchema({ filePatterns, schema })`                                      |
| `<name>.structure.ts`           | Structure view and breadcrumbs from ranges: `defineStructure({ filePatterns, languages?, run })`                                                                     |
| `<name>.colors.ts`              | Gutter swatches that open the color picker: `defineColors({ filePatterns, run, present? })`                                                                          |
| `<name>.symbols.ts`             | Names for Go to Class, Symbol and File: `defineSymbols({ run })`                                                                                                     |
| `<name>.index.ts`               | An index of your own: `defineIndex({ filePatterns, entries })`, read with `queryIndex` and `allIndexKeys`                                                            |
| `<name>.search.ts`              | A tab of Search Everywhere, one per file: `defineSearch({ title?, run? })`                                                                                           |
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
| `<name>.checkin.ts`             | A check the Commit runs: `export const checkin = defineCheckinHandler({ beforeCheckin, afterCheckin })`; `commitMessage` fills the commit dialog's message           |
| `<name>.buildtool.ts`           | A build tool whose files the IDE watches: `export const buildTool = defineBuildTool({ name, settingsFiles, reload })`                                                |
| `<name>.sdk.ts`                 | An SDK type: `export const sdk = defineSdk({ name, executable, homes })`; a folder that holds the program is an SDK                                                  |
| `<name>.facet.ts`               | A facet of a module, offered where a file is found: `export const facet = defineFacet({ name, detect })`                                                             |
| `<name>.run.ts`                 | A run configuration type: `export const runConfiguration = defineRunConfiguration({ options, editor, run, producer })`                                               |
| `<name>.tests.ts`               | Navigate > Test, Test Subject and Create New Test: `defineTests({ filePatterns, findTests, findSubject, createTest })`                                               |
| `<name>.run-anything.ts`        | Commands in Run Anything (Ctrl twice) after a prefix: `defineRunAnything({ prefix, suggest, run })`                                                                  |
| `<name>.services.ts`            | A group of the Services tool window: `defineServices({ title, items, onOpen })`                                                                                      |

`intellij-svelte.config.ts` exports `config = defineConfig({ manifest, ... })`: the manifest is the plugin's identity;
`declarative`, `resources` and `languages` hold what needs no code (below)
Entrypoints are read through the bundler's own resolver, so `vite.resolve.alias`, `tsconfig` `paths`, `.ts` and `.svelte`
imports resolve the same in discovery, `dev` and `build`: what builds also discovers
Each kind is detailed in [API.md](../../API.md); `examples/todo` uses the first four, `examples/language-mini` the five editor kinds and the editing kinds, `examples/css-completion` the CSS of the components in the editor, `examples/cosmetics` the icons, tabs and badges, gutter icons and a styled notification

An option or a call that takes a closed set (a tool window's `anchor`, a page's `parent`, a highlighter's `layer`)
takes a member of `intellij-svelte/enums`, named as the IntelliJ Platform names it: `anchor: ToolWindowAnchor.LEFT`, the
same value as `"left"`. Every set is in [API.md](../../API.md#closed-sets-intellij-svelteenums)

## Top bar

An action goes into the top bar by its `group`: `ActionGroup.MAIN_TOOLBAR` (right), `MAIN_TOOLBAR_LEFT` or `MAIN_TOOLBAR_CENTER`
A button is an action with an `icon`; `isToggle: true` makes it a toggle, and an action's own `actionGroups` entry is a dropdown that holds several (`isPopup`)
An `icon` is an IDE icon name, an `.svg` or `.png` file, or a picture the host draws: `{ glyph: { fontFamily, codePoint } }`, `{ text, fontFamily }`, `{ svg }`, `{ png }`, `{ dataUri }`
The icon changes while the plugin runs: `update` answers `{ icon }` as the bar is drawn, and `action.setIcon({ name, path | image })` changes it at once

`<name>.toolbar.svelte` puts a whole component in the bar, for what a button cannot show (a timer, a counter)
Its CSS sizes it; `defineToolbarWidget({ placement: ToolbarPlacement.CENTER })` says where, and nothing is required

```svelte
<script lang="ts" module>
  import { defineToolbarWidget, ToolbarPlacement } from "intellij-svelte/entrypoints";

  export const toolbar = defineToolbarWidget({ placement: ToolbarPlacement.CENTER, text: "Pomodoro" });
</script>

<script lang="ts">
  let seconds = $state(1500);
</script>

<span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
```

`examples/todo` has a button (`refresh-bar.action.ts`), a toggle, a dropdown and a widget (`clock.toolbar.svelte`) in its top bar

## Terminal

`intellij-svelte/terminal` opens and types into tabs of the IDE's Terminal tool window
`terminals.getOrCreate({ name, command })` finds the tab by name or starts it, and `sendText(text, { shouldExecute, isBracketedPaste })` types as the user would; `show`, `dispose`, `onExit` and `onClose` are on the handle
`selectionReference()` (from `intellij-svelte/ide`) is the selected text as an `@src/a.ts#L4-9` reference, to hand to a tool that reads files, and `readSelection()` is the raw selection
An action that runs only with text selected sets `enabledWhen: { hasSelection: true }`

```ts
export const action = defineAction({
  text: "Send Selection to Claude",
  shortcut: "control alt C",
  enabledWhen: { hasSelection: true },
  async run() {
    const claude = await terminals.getOrCreate({ name: "Claude", command: "claude" });
    await claude.sendText(`${await selectionReference()} `, { shouldExecute: false });
  }
});
```

The build adds the Terminal plugin only when the plugin imports `intellij-svelte/terminal`; a plugin built without it says so when a `terminals` call runs
`examples/terminal-mini` is this action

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

How a component looks and where it sits is [CSS](styling.md), not props
`<Icon name="AllIcons.Actions.Copy" />` draws an icon of the IDE, and `Button`, `Label`, `Link` and `Tab` take `icon` (a name, completed from the IDE's own catalogue) or `iconSrc` (an `.svg` or `.png` path); see [Icons](../../API.md#icons)
A `WebView` shows a page in the IDE's browser; using it is all the plugin does, the build adds the browser dependency
The dependency is optional: in an IDE with no built-in browser, such as Android Studio, the plugin still loads, the view
says why it is empty, and `onunavailable` reports a `WebViewUnavailableReason`; `offscreen.createDocument` and
`documentPictureInPicture.requestWindow` reject there with a `NotSupportedError`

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

The keys (`resources`, `declarative.*`) are in [API.md](../../API.md#declarative-contributions)
The types are generated by `bun run gen:manifest --ide <IDE folder>` in this package; a plugin's build never runs it
