# Editor features and languages

Language features, languages with and without code, and run configurations

## Language features

The language and editor kinds are **providers** (diagnostics, highlighting, inlays, completion, hover, references,
intentions, folding, line markers and editor banners): each names the files it covers with `filePatterns` and answers for one file at a
time, from its text alone

```ts
// entrypoints/todo.diagnostics.ts
import { defineDiagnostics } from "intellij-svelte/entrypoints";
import { matchRanges } from "intellij-svelte/language";

export default defineDiagnostics({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /TODO/ }).map(({ start, end }) => ({ start, end, message: "A todo is left" }))
});
```

A pattern with no `/` matches the file's name (`*.md`, `*.{ts,js}`); one with a `/` matches the end of its path, where
`*` stays within a folder and `**` is any number of folders (`src/**/*.ts`). A leading `!` leaves files out:
`["*.{svelte,ts,js}", "!*.d.ts", "!*.svelte.ts", "!**/generated/**"]`. Actions' `enabledWhen`, run and debug
configurations and the cosmetic kinds read their patterns the same way

A diagnostic can carry `tags` (`DiagnosticTag.UNUSED` draws it greyed out, `DEPRECATED` struck through) and
`related` places (`{ path?, start, end, message }`), which its tooltip lists as links. A fix of a diagnostic, and an
intention (`<name>.code-actions.ts`), is one shape: `{ title, edits, selection, command }`. An edit with a `path`
changes another file (its offsets counted in that file's current text), and every edit is one undoable command,
undone together across files. `selection: { start, end? }` puts the caret (or selects) in the text the edits leave,
and `command(context)` runs in Node once they are made, for a step the edits cannot express: open a file, ask the
user, call a server. A fix with only a `command` is fine; Alt+Enter previews the edits of the file as a diff

```ts
fixes: [
  {
    title: "Move it to ideas.md",
    edits: [
      { start, end, text: "" },
      { path: ideas, start: 0, end: 0, text: heading }
    ],
    command: () => openFile({ path: ideas })
  }
];
```

`<name>.highlighting.ts` (`defineHighlighting(...)`) paints a language that has no `grammar`: `run` returns ranges,
each in one of `styles` or one of the IDE's keys (`style: "DEFAULT_KEYWORD"`). Each style is a key of Settings >
Editor > Color Scheme, on a page named after the plugin, that takes what it does not say from `inheritsFrom` (so
every theme colors it) and draws its `foreground`, `background` and `fontStyle` until the user recolors it. It is
painted again as the user edits, and a style added or changed under `dev` applies at once

```ts
export default defineHighlighting({
  filePatterns: ["*.md"],
  styles: { doneTask: { inheritsFrom: "DEFAULT_LINE_COMMENT", fontStyle: FontStyle.ITALIC } },
  run: ({ text }) => matchRanges({ text, pattern: /^- \[x\] .+$/m }).map(range => ({ ...range, style: "doneTask" }))
});
```

`<name>.typing.ts` (`defineTypingRules(...)`): `autoClosingPairs`, `replacements` and `onEnterRules` run inside the IDE,
so a keystroke never waits for Node. `onTyped(event, signal)` runs afterwards and returns text edits; they are dropped
when the document changed meanwhile, and `signal` aborts at the next keystroke.

`<name>.editor-actions.ts` (`defineEditorActions(...)`) gives the editor's structural actions one file. `selectionRanges`
and `statements` return ranges of the whole document, which the IDE keeps per version and reads without waiting:
Extend Selection (Ctrl+W) grows through the ranges around the caret, and Move Statement Up/Down swaps the statement on
the caret's line with its sibling. `joinLines`, `smartEnter` (Complete Current Statement) and `paste` run after the IDE's
own action and return text edits, or `{ edits, caret }`; like `onTyped`'s, they are dropped when the document changed.

An icon provider (`defineIconProvider(...)`) is never waited for: the IDE paints its own icon until `run` answers, then
keeps the answer until the file is saved or `refreshProviders("icons")` is called. A completion item may say its
`priority`: higher rows come first.

`<name>.inline-completion.ts` (`defineInlineCompletion(...)`) shows ghost text: `run(request, signal)` returns the text,
nothing, or an async iterable of its pieces. It is asked once typing pauses for `debounceMs` (150 unless it says), and
`signal` aborts when the user types on or dismisses the suggestion, so hand it to `fetch`

`<name>.previews.ts` (`defineEditorPreviews(...)`) draws inside the editor: a picture, a colour square or characters
beside a range, a styled range (background, gutter icon, error stripe mark) and a hover. `find` answers for a document;
redrawing as the user types, after `onDidChange`, and on a hot swap is done for you, and `onPreviews` hands over a
controller to turn them off, clear or refresh them ([API.md](../../API.md#previews-inside-the-editor))

`<name>.css-properties.ts` (`defineCssProperties({ properties })`) declares the custom properties a plugin defines
(design tokens, theme resources): each a `name`, the `@property` `syntax` of what it holds (`<color>`, `<length>`,
`<length>{1,4}`, `*`) and its `light` and `dark` value. The one file is the completion, diagnostics, gutter, hover and
inlay provider of every `var()` of them: `border-radius: var(--` offers only what fits a radius (by the property's
grammar in mdn-data), a `var()` of the wrong type is underlined, a colour gets a swatch (split light | dark), a radius a
corner and a side shorthand a box, and other values show inline. Names a plugin echoes in text read through
`nameToWords` (`AccentAAFillColorDefaultBrush` is "accent AA fill color default brush"), and words in a picture use
`PICTURE_FONT`, which the IDE sets in its own UI font

`<name>.folding.ts` (`defineFolding(...)`) gives ranges to fold, `<name>.markers.ts` (`defineMarkers(...)`) gutter
icons with where a click leads, and `<name>.banner.ts` (`defineBanner(...)`) a message with actions above the editor

The IDE never waits for a provider on the UI thread, and a provider that fails is reported once in the log
Under `dev`, a provider added, edited or removed applies at once, in the same Node process
The options of each kind, what `run` gets and returns, and what references can and cannot do are in [API.md](../../API.md#language-features)

An index (`<name>.index.ts`) keeps every match of its patterns under the text of the `key` group, so
`queryIndex("<name>", key)` answers with `{ key, path, start, end }` without opening a file. The patterns run in the
IDE as it indexes, so the build rewrites them for Java and refuses what Java reads differently (backreferences, a
lookbehind with no longest length, escaped letters).

A project may have no index yet, or never get one. `queryIndex` and `allIndexKeys` wait a minute for it, or as long as
`{ timeoutMs }` says (`0` reads what there is now, which is what a provider does) or until `{ signal }` aborts, then
reject with `CapabilityUnavailableError`. `hasCapability("index")` and `onCapabilityChanged("index", listener)` say how it
stands. What else works without an index is in [What a project may lack](../capabilities-and-projects.md).

A tree decorator (`<name>.file-decorations.ts`) answers `{ badge, color, tooltip, icon, isHidden }` for a file or folder of the
project view. The IDE draws without waiting and redraws as answers arrive; a file is asked about again once its
content changes, and `refreshProviders("tree")` asks about all of them.

`children(node)` puts nodes under a file or folder: `{ label, children }` groups, `{ path }` is that file or folder
(moved into the group when it stood beside it), `{ label, path }` is a node of your own that opens the file. Labels
are unique among the nodes beside each other. A folder is asked again as files are added, removed or renamed in it.

An injection (`<name>.injection.ts`) gives the text of its pattern's `code` group another language, where that text
stands inside a string or comment of the file. The pattern runs in the IDE, rewritten for Java as an index's is.

## Gutter

Every gutter icon, from a line marker, a highlighter or a preview, is one shape: `icon`, `tooltip`, `label` (what a
screen reader says; the tooltip when left out), `alignment` (`GutterAlignment.LEFT`, `CENTER` or `RIGHT`), one of
`onClick`, `popup` or `target` (naming more than one fails with the fix), and a right-click `menu`. A click arrives as
`onClick({ path, line, offset })`; a menu entry is `{ title, icon?, onClick }`.

```ts
export default defineMarkers({
  filePatterns: ["*.md"],
  run: ({ text }) =>
    matchRanges({ text, pattern: /^# /mu }).map(({ start }) => ({
      offset: start,
      label: "Run section",
      alignment: GutterAlignment.RIGHT,
      onClick: ({ line }) => run(line),
      menu: [{ title: "Copy", onClick: copy }]
    }))
});
```

## Video previews

A video file previews as an image does. `videoImage` gives the first frame (or the frame at `at` seconds) as `{ png }`, the
shape every picture slot takes: a gutter icon, an inlay, a completion row, a documentation image. `videoPreview` adds the
length in seconds, the size and the codec; `videoDocumentation` is the finished hover HTML.

```ts
import { videoImage } from "intellij-svelte/web-apis/devices";

const icon = await videoImage("clips/intro.mp4", { at: 2 });
const mark = { icon, tooltip: "intro.mp4" };
```

The system's own decoder reads the file off the editor's thread, and nothing is bundled: Windows uses Media Foundation
(H.264 and HEVC in MP4, MOV and M4V; VP9, AV1 and WebM with Microsoft's video extensions), and macOS and Linux use an
`ffmpeg` on the PATH when there is one. Where no decoder exists the call rejects with `NotSupportedError` naming the file
and the fix, and the editor keeps its generic video icon. A thumbnail is cached by file, modification time and time, so
saving a new version of the video refreshes the preview in a `dev` run. Only a plugin that imports the devices subpath
ships the addon.

The kind of a file is read from its first bytes, never its extension or declared type: a `.png` that holds a JPEG or an SVG
draws as that, a `.mp4` that is a WebM previews as a WebM, and a text file named `.mp4` is refused by name. A wrong
extension is said once, in a `dev` run, to the problem feed (`intellij-svelte problems`): which file, its extension, what it
holds and the name to give it ("rename it to .webm"); the preview still works. Every place that reads a picture from a
file goes by its content: icons, gutter and popup images, `url(...)` in a stylesheet, cursor files, `data:` pictures in
documentation, and the host's own drawing of a `{ png }` (a video or an SVG under a picture's name is never drawn as a
raster). Pictures are limited to 16384 pixels a side and 64
megapixels.

## Pictures follow their files

A preview made from a file updates when the file does: overwrite `public/logo.png`, re-export a video, rename or delete
a picture, and the inlay, gutter icon, completion row and hover that showed it draw the new one with no edit and no
reopening. There is nothing to configure. The framework notes every file a provider's answer read (`readIconSource`,
`videoImage`, `videoPreview`, `videoDocumentation`, a CSS `url(...)` cursor) as it reads it, watches the folders of those files
while an editor shows the answer, and asks that kind of provider again once the file has been quiet for a moment. A burst of
writes is one refresh. A file still being written keeps the last good picture until it reads again; a deleted one shows
whatever your provider answers for a missing file, and the picture comes back when the file does. Quick Documentation and
completion rows pick up the new picture the next time they open. Closing the last editor of a document ends its watch (a split of the same file keeps it), and a file no answer reads
is not watched at all. The watch names the provider in `refreshProviders`, so only the provider that read the file is asked
again, and a documentation popup that is open stays as it is until the next hover. File icons and tree decorations, which
are asked once per node, are watched too: the 1024 newest answers are kept.

A column of text beside the lines, as VCS blame draws one, is `<name>.gutter-text.ts` (`defineGutterText(...)`): each
line has `text`, `color`, `background`, `isBold`, `isItalic`, `tooltip`, `onClick` and `menu`. `refreshProviders("gutterText")`
asks it again. In tests, `runProvider` covers markers, gutter text and colors, and `clickGutter` runs a click.

| IntelliJ feature                                                      | Ours                                                                                  | Gap                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------- |
| Line marker icon, tooltip, navigation                                 | `markers`                                                                             | none                    |
| Click action                                                          | `onClick({ path, line, offset })`                                                     | none                    |
| Right-click menu                                                      | `menu: [{ title, icon?, onClick }]`                                                   | none                    |
| Alignment                                                             | `GutterAlignment` enum                                                                | none                    |
| Accessible name                                                       | `label`, falls back to the tooltip                                                    | none                    |
| Popup on click                                                        | `popup` HTML; an `<img>` may be `AllIcons.*`, a `data:` picture or a `public/` file   | unchecked live          |
| Blame-style column                                                    | `<name>.gutter-text.ts` (text, colour, background, bold/italic, tooltip, click, menu) | new, unchecked live     |
| Stripes and line status                                               | `gutterColor`, `lineStatus`                                                           | none                    |
| Run gutters                                                           | their own model                                                                       | not unified             |
| Folding                                                               | `<name>.folding.ts`                                                                   | none                    |
| Colours                                                               | `<name>.colors.ts`                                                                    | none                    |
| Previews' gutter icon                                                 | `gutterIcon` only                                                                     | no click, menu or popup |
| Toggle icons (breakpoint-like), drag and drop, `ActiveGutterRenderer` |                                                                                       | not done                |

## Languages without code

A language is data in the config; `{ id, fileExtensions }` alone is a whole one, and a TextMate grammar or a language
server adds highlighting and intelligence

```ts
languages: [{ id: "Toy", fileExtensions: ["toy"], lineComment: "#", textMateGrammar: "syntaxes/toy.tmLanguage.json" }];
```

All keys are in [API.md](../../API.md#languages-without-code); `examples/language-data` is a language, a theme, a live
template and a keymap with no code

Each language is a live template context: a template of `resources` applies only in its files when its `<context>`
names the language's id in upper case, every other sign an underscore (`<option name="TOY" value="true"/>`)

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

## Run configurations

`<name>.run.ts` adds a type to Run/Debug Configurations. Only `run` is required: it names the program, and its
output shows in the Run tool window

```ts
export default defineRunConfiguration({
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
- "Set Value" in the Variables view changes a variable when the adapter says it can (`supportsSetVariable`)
- An adapter's `runInTerminal` opens a tab of the IDE's terminal running the program (an argument with a double quote
  is refused), and its `startDebugging` opens a child session in a tab of its own, on the same adapter (a new
  connection to a `{ port }`, a new process of a `{ command }`), stopped with its parent
- Not supported: data and function breakpoints
- Under `dev`, adding, editing and removing `debug` applies live; a session already running keeps its adapter

See `examples/runner-mini`, whose `public/steps-adapter.mjs` debugs a toy language

### Coverage

Add `coverage` and "Run with Coverage" runs the configuration, then shows the LCOV report it wrote in the Coverage tool window and the editor's gutter

```ts
coverage: {
  run: () => ({ command: "npx", args: ["vitest", "run", "--coverage"] }),
  report: () => "coverage/lcov.info"
}
```

- `report` is relative to the run's folder (its `cwd`, else the project's); a relative file inside the report is the
  project's
- `run` is what a coverage run starts; `run` of the configuration when left out
