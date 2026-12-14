# Capabilities plan

The contract every agent works from, so two plugins can move onto this
framework: `winui-svelte/ide/webstorm` (language features) and
`ide-code-walkthrough/intellij` (web pages, editor decorations)
Delete this file once the work lands; the README and the code are the record

## Rules that hold for every capability

- One capability is one **area**, with one folder or file per side and one line
  in each aggregator; nothing else is shared, so areas can be built in parallel
  - TypeScript contract: `src/protocol/areas/<group>/<area>.ts` exports its
    `<Area>MessageType` (`as const`, UPPER_CASE keys, camelCase wire values),
    its zod schemas, its `<Area>ProtocolMap` interface and its
    `<AREA>_SCHEMAS` record; `names/message-type.ts`, `protocol-map.ts` and
    `schemas/schemas.ts` only merge the areas
  - TypeScript API: `src/<area>/` (or `src/ide/<area>.ts` for a small one),
    exported through one subpath in `package.json`; named exports only, no
    work at import time, so an unused area is not bundled
  - Kotlin: `host/src/main/kotlin/com/avi12/intellijsvelte/<area>/`, registered
    by one entry in the handler list (`ide/IdeHandlers.kt`) or the widget
    registry (`ui/widgets/WidgetFactory.kt`); message names in
    `wire/MessageType.kt`, payload keys in `wire/Field.kt`
- An **entrypoint kind** is one module `src/pipeline/kinds/<group>/<kind>.ts` that
  says: the file-name pattern, the export it reads, its options schema, how it
  plans, the `plugin.xml` lines it adds, and the lines it adds to the generated
  entry; `discover.ts`, `plan.ts`, `plugin-xml.ts` and `entry-module.ts` only
  iterate the kinds
- Every message is validated by zod on the Node side and by the host's typed
  accessors; a wire value is never trusted
- Language features work on **text and offsets only**: the host sends
  `{ path, languageId, text, version }` and Node answers with ranges; the host
  caches per document version, refreshes off the UI thread and never blocks
  typing on Node (a late answer for an old version is dropped)
- Web-shaped where the web has a shape (`postMessage`, `EventTarget`,
  `CSS` variables); IDE-only things live under `intellij-svelte/ide`
- The dev server (`intellij-svelte dev`) must keep working for every kind
- House rules: `docs` of winui-svelte's `CLAUDE.md` (github.com/avi12/winui-svelte) (TS and
  the `.kt` row), no inline lint disables, no explicit return types, zod for
  loose data, files small and single-concern, no `!!`, `internal` by default

## Areas

| #   | Area               | Node API                                                                                                                                                                                              | Wire (Node to host unless marked)                                                                                                                                                                                                                                | Host API                                                                                                                                                                       |
| --- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `documents`        | `readDocument(path)`, `applyEdits({ path, edits, commandName })`, `scrollTo({ path, line, column })`, `onDocumentChanged`, `onEditorClosed`                                                           | `readDocument {path}` -> `{text, version, languageId} or null`; `applyEdits {path, edits[{start,end,text}], commandName, version?}`; `scrollTo`; host->Node `documentChanged {path, version}` and `editorClosed {path}` only after `watchDocuments {isWatching}` | `FileDocumentManager`, `WriteCommandAction` (one undoable command), `ScrollingModel`, `EditorFactoryListener`, `DocumentListener`                                              |
| 2   | `decorations`      | `addHighlighters({ path, ranges, style })` -> handle with `remove()`                                                                                                                                  | `addHighlighters {path, ranges[{startLine,endLine} or {start,end}], style{background?, gutterColor?, layer?}}` -> `{highlighterId}`; `removeHighlighters {highlighterId}`                                                                                        | `MarkupModel.addRangeHighlighter`, `LineMarkerRenderer`; colours are `#rrggbb(aa)` or a theme key                                                                              |
| 3   | `web-view`         | `<WebView src html onmessage bind:this>` component with `postMessage(data)`; page side `window.acquireVsCodeApi()`-compatible shim plus `window.intellijSvelte`                                       | widget tag `web-view` (attributes `src`, `html`, `assetsRoot`); Node->host `postWebViewMessage {id, message}`; widget event `message {data}`                                                                                                                     | `JBCefBrowser`, `JBCefJSQuery`, local resource handler; theme pushed as CSS variables and `data-theme`; needs `com.intellij.modules.jcef`                                      |
| 4   | `embeds`           | `mountEmbed({ component, props, path, afterLine })` -> handle with `dispose()`                                                                                                                        | `embedSurface {path, afterLine, surface}` -> `{embedId}`; `disposeEmbed {embedId}`; content arrives as ordinary commits for that surface                                                                                                                         | `EditorEmbeddedComponentManager.addComponent`, sized to its content                                                                                                            |
| 5   | `actions`          | `defineCommand({ ..., run(context) })`, `action.setTitle` and `action.setSelected` of `intellij-svelte/web-apis`, groups in the config (`actionGroups: [{ id, text, parent, isPopup }]`)              | `actionPerformed` gains `context {path?, selectedPaths[], selectionStart?, selectionEnd?}`; `setActionState`                                                                                                                                                     | `AnAction.update` on BGT reading cached state, `CommonDataKeys`, `<group>` in `plugin.xml`                                                                                     |
| 6   | `secrets`          | `credentials.get`, `store`, `delete` (`intellij-svelte/web-apis`)                                                                                                                                     | `readSecret {key}` -> `string or null`; `writeSecret {key, value or null}`                                                                                                                                                                                       | `PasswordSafe`, off the UI thread                                                                                                                                              |
| 7   | `settings` kind    | `<name>.settings.svelte` with `defineSettingsPage({ title, parent })`                                                                                                                                 | host->Node `surfaceOpened` for surface `settings:<name>`                                                                                                                                                                                                         | one generic `Configurable` hosting the surface; values are saved by the component through storage (apply is immediate)                                                         |
| 8   | `workspace`        | `onFilesChanged(listener)`, `listFonts()`, `readThemeColors()`, `resolveReferences(path)`, `sendKeys(keys)`                                                                                           | `watchFiles {isWatching}` then host->Node `filesChanged {paths[]}`; `listFonts` -> `string[]`; `readThemeColors` -> `{[key]: "#rrggbb"}`; `resolveReferences {path}` -> `string[]`; `sendKeys {keys[]}`                                                          | `BulkFileListener`, `GraphicsEnvironment`, `EditorColorsManager`, PSI references in a read action in smart mode, `java.awt.Robot`                                              |
| 9   | `diagnostics` kind | `<name>.diagnostics.ts`: `defineDiagnostics({ shortName, displayName, level, filePatterns, run(document) })` returning `[{ start, end, message, severity, fixes: [{ title, edits }] }]`               | host->Node `diagnose {provider, path, languageId, text, version}` -> diagnostics                                                                                                                                                                                 | `ExternalAnnotator` (collect / annotate off the UI thread / apply) plus an inspection entry so the short name, level and batch inspection keep working; fixes are `applyEdits` |
| 10  | `inlays` kind      | `<name>.inlay-hints.ts`: `defineInlayHints({ filePatterns, run(document) })` returning `[{ offset, image: { svg } or { png }, width, height, tooltip }]`                                              | host->Node `inlays {provider, path, languageId, text, version}`                                                                                                                                                                                                  | inlay provider serving a per-version cache, filled asynchronously, then the daemon is restarted for that file                                                                  |
| 11  | `completion` kind  | `<name>.completion.ts`: `defineCompletion({ filePatterns, run({ ...document, offset }) })` returning `[{ label, insertText, replaceStart, replaceEnd, detail, image?, fontFamily?, documentation? }]` | host->Node `complete {provider, path, languageId, text, offset}`                                                                                                                                                                                                 | `CompletionContributor` waiting on the answer with `checkCanceled` and a timeout                                                                                               |
| 12  | `hover` kind       | `<name>.hover.ts`: `defineHover({ filePatterns, run({ ...document, offset }) })` returning `{ start, end, html } or null`                                                                             | host->Node `hover {provider, path, languageId, text, offset}`                                                                                                                                                                                                    | documentation provider returning the HTML                                                                                                                                      |
| 13  | `references` kind  | `<name>.references.ts`: `defineReferences({ filePatterns, run(document) })` returning `[{ start, end, target: { path, start, end } }]`                                                                | host->Node `references {provider, path, languageId, text, version}`                                                                                                                                                                                              | `PsiReferenceContributor` over a per-version cache, resolving to the PSI element at the target range; enables navigation, find usages and rename across what Node linked       |

`filePatterns` are globs on the file name (`*.svelte`, `*.{ts,js}`); the build
writes each provider's patterns into `intellij-svelte.properties`, and the
host asks Node only for files that match

## Phases

1. **Foundation** (one agent): split the protocol, the Kotlin handlers and the
   pipeline into areas and kinds as above, moving what exists (`tool windows`,
   `actions`, `background`, notifications, dialogs, editor, clipboard,
   properties) with no behaviour change; all gates stay green
2. **Areas in parallel** (three agents, disjoint areas):
   A = 1, 2, 3, 4 (documents, decorations, web view, embeds);
   B = 9, 10, 11, 12, 13 (language features);
   C = 5, 6, 7, 8 (actions, secrets, settings, workspace)
3. **Migrations in parallel** (two agents), each in a new folder beside the
   Kotlin plugin it replaces, reusing the TypeScript that already exists there
