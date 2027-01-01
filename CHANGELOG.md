# Changelog

All notable changes to this project are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.0.4]

### Added

- One build runs in the IDEs of today and in windows with several projects or projects without an index, as JetBrains
  Focus will have. `hasCapability("index" | "browser" | "terminal")` and `onCapabilityChanged` say what a project has now,
  and a call that lacks it rejects with `CapabilityUnavailableError`
  ([docs](docs/capabilities-and-projects.md))
- `queryIndex`, `allIndexKeys` and `resolveReferences` take `{ timeoutMs, signal }`, and an aborted call ends in the IDE
  too
- `defineExtension` takes `needs: ["index"]`, for an extension with nothing to say without one
- `runForPluginLifetime` hands its task a `signal` that aborts when the plugin stops, so a start still under way then can
  end instead of coming up beside the one of the next run
- Every math function of CSS works in a component's style, nested and in any unit: `round()`, `mod()`, `rem()`, `abs()`,
  `sign()`, the trigonometry, `pow()`, `sqrt()`, `hypot()`, `log()`, `exp()`, `progress()`, `calc-mix()`, `clamp()` with
  `none`, and the constants `pi`, `e` and `infinity`. A result outside what a property takes is moved into its range
- `calc()`, `min()`, `max()` and `clamp()` mix percentages with lengths where a property takes both, such as `width:
  min(100%, 400px)`
- `random()` and `random-item()` with their sharing keys, and `ident()`. An element keeps what it drew
- `currentcolor` and the system colors (`Canvas`, `ButtonText`, `AccentColor`...), which are the IDE theme's own;
  `contrast-color()`, `alpha()`, every space of `color()`, `none`, any number of colors in `color-mix()`, and `longer`,
  `increasing` and `decreasing hue`
- Every finished feature of JavaScript works in `.ts`, `.js`, `.svelte`, `.svelte.ts` and `.svelte.js` files, in `dev`,
  after a hot swap, in a build and in tests; `docs/javascript-support.md` lists them with the few exceptions
- `import text from "./note.sql" with { type: "text" }` reads the text of any file, in `dev`, in a build and in
  `intellij-svelte.config.ts`
- A built plugin keeps the class fields JavaScript has whatever `tsconfig.json` says, as `dev` does: one that named no
  `target` lost the fields with no value and called a superclass's setters
- `using` and `await using` work in components and rune modules, those of web pages included. At the top of a component's `<script>` they are an
  error that says what to write instead
- `Map.prototype.getOrInsert`, `Iterator.concat`, `zip`, `chunks`, `includes` and `join`, `Math.sumPrecise` and base64
  of `Uint8Array` work on every supported Node: a built plugin brings along the ones it names, and their types come with
  `intellij-svelte/entrypoints`
- A minified build keeps the names of classes and functions, so `error.name` reads as it does in `dev`; a bundle grows
  by about a tenth
- Every CSS property takes `inherit`, `initial`, `unset`, `revert`, `revert-layer` and `revert-rule`, and `all` sets
  them all: `all: unset` takes a component's native look away, `revert` brings it back
- Selectors: the form pseudo-classes (`:required`, `:invalid`, `:user-invalid`, `:read-only`, `:placeholder-shown`,
  `:in-range`, `:default`...), `:open`, `:modal`, `:popover-open`, `:link`, `:lang()`, `:nth-child(2n of .row)`,
  `[name="a" i]`, escapes and `@namespace`
- `isRequired` on `TextField`, `TextArea`, `SearchField`, `CheckBox` and `ComboBox`: an empty one is `:required` and
  `:invalid` to a stylesheet
- `@scope` without a root, inside a rule or inside another `@scope`; `@custom-media`; `@import` with `layer()`,
  `supports()` and a media query; `@supports` with `at-rule()` and `font-format()`
- `@container` by a name alone, with `style()` over custom properties, ranges or any property, and with `scroll-state()`
  (`scrollable`, `scrolled`, `stuck`)
- `attr()` with a type and a fallback, `env()`, `if()`, `inherit()`, `sibling-index()`, `sibling-count()` and functions
  of your own with `@function`
- `::backdrop` on `Dialog` and `Popup`, `::checkmark` on `CheckBox`, `::picker(select)` and `::picker-icon` on
  `ComboBox`
- `@media` answers `device-width`, `device-height`, `inverted-colors`, `overflow-block`, `dynamic-range` and the rest of
  the web's features, and takes `calc()`; Windows' transparency switch answers `prefers-reduced-transparency`
- A media query with a keyword its feature does not have, such as `(hover: yes)`, is skipped with a warning; it never
  matched before
- What nothing in an IDE can match (`:visited`, `::part()`) is left out of its selector list with the reason, and the
  rest of the rule applies
- `@import` with a layer, a condition or a media query loaded its file as if it had none
- A `;`, a `}` or a `/*` inside a string or a `url()` no longer ends a declaration, a rule or a comment
- Layers without a name in two files were one layer
- `(prefers-reduced-motion)` alone matched when the user had no preference
- Borders in every CSS style with a width, style and color per side, elliptical and percent `border-radius`,
  `corner-shape`, `border-image` and `border-shape`
- `clip-path` with every basic shape, `mask` and its longhands, `mask-border`, `mix-blend-mode`, `isolation`,
  `background-blend-mode` and `backdrop-filter`
- 3D transforms: `perspective`, `transform-style`, `backface-visibility`, `matrix3d()` and the third axis of
  `translate`, `rotate` and `scale`
- Backgrounds take `background-origin`, `background-clip` (also `text` and `border-area`), `background-attachment`,
  `space` and `round`, any length, and gradients in any color space; `image-set()`, `cross-fade()`, `filter()` and
  `image()` are pictures too
- `object-fit`, `object-position`, `fill`, `stroke` and the like style an `SvgImage`
- A `-webkit-` name counts as the standard property where both mean the same
- The rest of CSS layout: every `flex-basis`, `row-reverse`, `column-reverse` and `flex-wrap: balance`, all of box
  alignment with the `place-*` shorthands, `space-*`, baselines and `safe`/`unsafe`, percent heights, `min-content`,
  `max-content`, `fit-content`, `stretch`, `calc-size()`, `aspect-ratio` at any size, `box-sizing`, percent paddings and
  gaps, automatic and negative margins, `margin-trim`
- A panel scrolls with `overflow: auto` or `scroll`, per axis
- `display: inline-block`, `inline-flex`, `inline-grid`, `flow-root`, `contents` and `table` with its rows, cells and
  captions; `visibility`; `contain`, `content-visibility` and `contain-intrinsic-*`; `field-sizing`; `reading-flow` and
  `reading-order`; `zoom`
- Logical properties such as `margin-inline-start` follow `direction: rtl`
- Every `cursor` keyword, and `url()` cursors with a hot spot and fallbacks
- `pointer-events`, `interactivity: inert`, `user-select`, `touch-action`, `resize` and `window-drag`
- `appearance: none` and `base-select`, `caret`, `caret-shape` and `caret-animation`; `accent-color` also colors a radio
  and a slider
- Scroll snapping, `scroll-margin`, `scroll-padding`, `scroll-behavior`, `overscroll-behavior`, `overflow-anchor`,
  `scroll-initial-target`, `scrollbar-gutter` and `scroll-axis-lock`, on scroll panes, scrolling panels, lists, trees,
  tables and text areas
- `color-scheme` decides which side `light-dark()` and the system colors take in an element and what is in it
- `interest-delay`, `ime-mode`, `speak-as` and `frame-sizing`
- A property can be refused for one value alone, with the reason, such as `user-select: text` on a button
- Every CSS property moves with `transition` and `@keyframes`: numbers, lengths with percentages, colors, lists,
  transforms and gradients are blended, the rest flips half way
- The `transition-*` longhands, `transition-behavior: allow-discrete` (an element fades out before `display: none`),
  lists of animations, `animation-play-state`, `animation-composition`, `steps()` and `linear()`
- Scroll-driven animations (`animation-timeline`, `scroll-timeline`, `view-timeline`, `animation-range`,
  `timeline-scope`) and scroll-triggered ones (`animation-trigger`, `timeline-trigger`)
- `offset-path` and its properties move an element along a path, a shape or a `ray()`
- `interpolate-size: allow-keywords` moves a size to and from `auto`
- A custom property registered with `@property` moves everything that reads it, in children too
- `::before`, `::after` and the other pseudo-elements have transitions and animations of their own
- Labels, links, buttons, check boxes and radios wrap, break, balance, clamp, justify and indent their text as CSS says
  (`white-space`, `text-wrap`, `overflow-wrap`, `line-clamp`, `text-align: justify` and the rest)
- `text-decoration` in all its longhands, `text-emphasis`, `-webkit-text-stroke`, `initial-letter`, `::first-letter`,
  `::first-line`, `vertical-align` and `text-box` on those components
- `text-decoration` on a panel strikes out or underlines the labels, links, check boxes and radios in it
- `writing-mode` and `direction`, also for sliders and progress bars
- `@font-face` reads WOFF and WOFF2, `unicode-range`, weight and width ranges, `local()`, metric overrides and
  `size-adjust`, and a family may have several files
- Variable fonts (`font-weight`, `font-width`, `font-variation-settings`, optical sizes) and the palettes of color fonts
  (`font-palette`, `@font-palette-values`, `palette-mix()`)
- `font-family` falls back letter by letter through the whole list; `font-variant-*`, `font-feature-settings` and
  `@font-feature-values` work
- Counters, `@counter-style`, `quotes`, `list-style` with `::marker`, pictures and alternative texts in `content`
- `break-before` and `break-after` in a panel with columns
- A stylesheet warns about a font file Java cannot read or draws only in part, with what to ship instead
- Grids take every track CSS has (`minmax()`, `fit-content()`, `repeat(auto-fill, ...)`, lengths, named lines),
  `grid-auto-*`, `dense`, line placement and the `grid` and `grid-template` shorthands, `subgrid`, and `display:
  grid-lanes` for masonry
- Multi-column panels (`columns`, `column-*`), `float` and `clear`, and `shape-outside` with `shape-margin` and
  `shape-image-threshold`. The lines of a label that wraps go around a float
- Lines in the gaps of flex, grid and multi-column panels: `column-rule`, `row-rule`, `rule` and their lists, breaks and
  insets
- `position: fixed` and `sticky`, offsets in percent and `calc()`, and anchor positioning (`anchor-name`, `anchor()`,
  `anchor-size()`, `position-area`, `@position-try`, `position-visibility`)
- CSS previews read every color a value can say by itself: names, hwb(), lab(), lch(), oklab(), oklch(), color(),
  color-mix(), relative colors, contrast-color() and light-dark() in each theme.
- Gradient pictures follow the color space, hue direction, hints, units, sizes and repeats a value names. A gradient
  whose color is not known has no picture instead of a wrong one.
- New value pictures: linear() easings, rect(), xywh(), path() and shape(), border-shape, offset-path, corner-shape, and
  the translate, rotate and scale properties.
- Shadows, transforms, filters and font shorthands are drawn right in any unit and with calc() and the other math
  functions.
- Var() is found after comments and quoted strings, in names with digits or non-ASCII letters, and in if() branches, so
  its type check, swatch and hint work there too.
- The var() type check no longer reports a percentage in letter-spacing and word-spacing, a number in SVG geometry
  properties, or an identifier where a property takes keywords.
- A color custom property always shows a swatch or its text, and a radius such as 1.5rem is drawn at its real size.
- Completion rows have pictures for corner-shape, flex-wrap, position-area, text-box-trim, field-sizing, column and row
  rules, and the list counters.
- CSS value completion documents every keyword browsers ship, including position-area, position-try-fallbacks, stretch,
  base-select, gap decorations, revert-rule and the values a shorthand takes from its longhands
- `symbolAt` and `defineSymbolDocs` know CSS functions, at-rules, pseudo-classes, pseudo-elements and units
  (`SymbolKind.CSS_FUNCTION`, `CSS_AT_RULE`, `CSS_PSEUDO`, `CSS_UNIT`)
- HTML attribute completion documents 62 more attributes, such as commandfor, closedby, shadowrootmode and
  fetchpriority, and their values
- `resolveDocLinks` links the MDN page of every JavaScript and web platform member, static ones included
- Docs guide, if wanted: private fields stay private under `dev`; an edited first value of a field is still state that a
  living object keeps.
- A page imports a `CSSStyleSheet` with `import sheet from "./x.css" with { type: "css" }` in `dev`; an edit changes
  that sheet in place.

### Changed

- **Breaking:** `resolveReferences` rejects when the project has no index or the search runs out of time; it answered an
  empty list. It waits for the index up to a minute (was 5 seconds) unless `timeoutMs` says otherwise
- **Breaking:** a web view's `onunavailable` gets `missing` (`"browser"` or null) instead of `reason`, and
  `WebViewUnavailableReason` is gone
- **Breaking:** `offscreen.createDocument` and `documentPictureInPicture.requestWindow` reject with
  `CapabilityUnavailableError` in an IDE without a browser; it was a `NotSupportedError`
- Completion, hover, diagnostics, intentions, run configurations and the other features that need no index work while the
  IDE indexes. A class `defineExtension` writes is called then too, unless it says `needs: ["index"]`
- With several projects open, a settings page, a link or an error report goes to the project it is about, or else to the
  one last worked in, never to the first of the list. A settings page and a link ask when nothing tells them apart
- `ch`, `ex`, `cap` and `ic` read the measures of the IDE's fonts and `lh` the element's line height, where they were
  fixed shares of the font size; `1rem` on the root element is its own font size
- **Breaking:** Node 24.5 is the oldest Node that runs `dev` and `build` (was 24). Before it, `dev` could draw no
  component; the commands now say so. A built plugin's own code still runs on any Node 24
- **Breaking:** a declaration whose `var()` or other function gives nothing leaves the property `unset`, as on the web;
  the value before it used to stay
- **Breaking:** a custom property is worked out on the element that sets it, so a child that changes a variable it was
  made from no longer changes it
- **Breaking:** cascade layers are ordered by their first mention across the stylesheets, and a layer's own rules win
  over those of the layers inside it; `style="..."` wins over every layer, also among `!important` declarations
- **Breaking:** a pseudo-element counts one in the specificity, `&` weighs as the heaviest selector of the rule around
  it, and a declaration written after a nested rule comes after it
- **Breaking:** `:first-child` and the other positions match an element at the top of a surface, which is a sibling of
  the others there
- **Breaking:** `border: solid` with no width is 3px wide, as on the web; it was 1px
- **Breaking:** a negative border width is refused, so a stylesheet with one fails its build
- `border-radius` rounds the background too, and `overflow: hidden` cuts the content to the rounded corners
- A background starts inside the border unless `background-origin` says otherwise, an inset `box-shadow` is painted
  under the content, and an `SvgImage` keeps its `padding`
- **Breaking:** `flex: 1` starts from a basis of 0, as in CSS, so such children end up equally long whatever they hold.
  Write `flex: 1 1 auto` for the space shared out on top of their content
- **Breaking:** a `width` in px is kept by a child of a block or column panel, which stretched it before; `max-width`
  now holds a stretched child
- **Breaking:** `align-items: normal` and `align-self: normal` stretch, as in CSS; they put the child at the start
- `flex-start` and `flex-end` are the sides a flow starts and ends at, so they change places in a reversed one
- A negative `padding` or `gap` is refused, and a negative `margin` on one side is accepted
- `aspect-ratio` on a box with no side in px sizes it instead of warning
- A short line shrinks its children by `flex-shrink` times their basis, as CSS does, instead of by how far each can
  shrink
- **Breaking:** `accent-color`, `caret-color` and `scrollbar-color` inherit, as in CSS, so a rule on a panel reaches
  every control in it and no longer warns there
- An element that gets the focus from the keyboard or from the app is scrolled into view, as on the web
- `grab`, `grabbing`, `not-allowed` and `progress` show a drawn cursor instead of the closest system one
- **Breaking:** a typo in a declaration inside `@keyframes` fails the build; it was dropped
- **Breaking:** what is no CSS name is no animation name (`animation: 1px`), and `transition: all` on a panel also moves
  the inherited colors of what is in it
- A change back takes only the time the first one had been under way, and a restyle no longer restarts a transition
- **Breaking:** `text-align` is inherited, as on the web. Buttons, combo boxes and inputs keep their own; a label in a
  centered panel is now centered
- **Breaking:** an unquoted `font-family` name with a bracket in it is refused; put such a name in quotes
- **Breaking:** the children of a grid fill their cell in both directions, as in a browser; set `align-items: start` for
  the old height
- **Breaking:** `z-index` on a child without a `position` counts only in a flex or grid panel, as in a browser
- **Breaking:** `position: fixed` and `sticky` work instead of being ignored with a warning, so a rule that did nothing
  now moves its element
- A function or a number in a CSS value is now `css-function` (`oklch()`) or `css-unit` (`px`) in `symbolAt`, not
  `css-value`; `defineSymbolDocs` hovers still find documentation written for the value or its property
- Under `dev`, an instance of a class costs about half the memory and less than half the time it did.
- `import data from "./x.json" with { type: "json" }` in a page has a default export alone, as the standard says;
  without the attribute the keys stay named exports.

### Fixed

- `flex: 1` with `min-height: 0` in a column that is as tall as its content is as tall as its own content, as on the
  web; it had no height
- Tab and Shift+Tab in a `TextArea` move to the next and the previous control, as on the web; Tab typed a tab character
- `ScrollPane.scrollTo()` and `TextArea.setSelectionRange()` called in an `$effect` no longer make it run again whenever
  the user scrolls or moves the caret, which put the old position back
- On Node 24, a capturing listener of `matchMedia` and the other web-shaped targets goes when it is removed with
  `removeEventListener(type, listener, true)`
- After a start of the IDE, `dev` swaps the newest host in once the IDE has loaded the plugin. It tried once, before
  that, and the plugin stayed on "Starting…"
- `intellij-svelte status` says that a new `dev` run builds, where it showed the end of the run before
- A `ComboBox`'s open list is as wide as its widest row also when a style sets the box's width; long rows were cut short
- The list of a `TextField`'s `suggestions` is as wide as its widest row, not only as wide as the field
- A slide of a `Reveal` costs less layout, also inside another: a frame measured what is in it several times over, and the
  panels beside it in which nothing changed. A slide no longer skips its start while its content is laid out for the
  first time
- An element inside one with `opacity`, a filter, a shadow or another painted effect, or beside one, no longer shows parts
  of what was painted before it, such as a row of a `Reveal` at two places at once
- Two editors asked at once no longer swap their quick fixes, and two Settings windows no longer switch each other's
  Apply button
- An extension's cached answer and a log column's commits stay in their own project
- A cancelled build-system sync shows as cancelled
- A `TextField` or `PasswordField` takes the `width` of its style; its count of columns won over it
- In a `Tree`, a click counts on the whole row its highlight covers, not on its text alone, and activates the row that was
  clicked even when the app selects another one meanwhile. A double click below the last row no longer activates the
  selected node
- A `change` listener of `matchMedia(...)` goes on hearing the theme change when nothing else keeps the list; a garbage
  collection silenced it. A device that is listened to with `once` is no longer asked for changes after the event
- In `dev`, code a swap left running still reaches a method of the host that now returns something else; the app's calls
  failed with a `NoSuchMethodError`
- `dev` in your own IDE: the plugin's app comes back by itself after a host swap it did not survive, such as one that
  changes the protocol version, instead of staying on its failure until the IDE starts again; open places are redrawn
  after a swap; and the app's console and problems reach `dev`, which read them from the wrong folder
- `dev` keeps the value a living object holds when an edit changes only the first value of its field; the edit reset it
- `dev` no longer keeps something in memory for each object the plugin ever made
- `intellij-svelte status` says whether the plugin's app runs in each open project, and why not
- `dev` no longer warns that the IDE restarted when only `dev` itself did, nor reports a swap that changed nothing
- `dev` no longer makes the IDE report startup activities of other plugins as errors when it replaces one of the host's
- Escapes in a quoted font name (`"My\20 Font"`) are read
- A document, source or file name with a U+2028 or U+2029 character broke the message that held it
- `dev` dropped the attributes of `import()`, had no `import.meta.resolve`, and refused files with a hashbang
- `dev` skipped a module imported only for what it does when `verbatimModuleSyntax` is on, which `create` sets
- An edit of a class reaches living objects for functions held in fields, fields with computed or quoted names, and
  statics set in a static block
- The blur of `filter: drop-shadow()` is as wide as on the web; it was half of that
- An SVG background stays sharp when it is enlarged
- Completion no longer offers `integer`, `ratio` or `names` as values of a property
- A check box keeps its accent color through a theme change
- `scrollbar-color` and `scrollbar-width` work on a tree and a table
- `@keyframes fadeIn` with a capital letter is found by `animation: fadeIn`
- An animation of an element that was made before it was on the screen plays when it first shows
- Two files of one font family, such as the Latin and the Greek part of a web font, were measured as one
- `symbolAt` in branches of `if()`, in `supports()` and `style()`, after strings and comments, and on names outside
  ASCII
- Documentation links of vendor CSS properties, event handler attributes, `role` and some `aria-` attributes that led to
  missing pages
- Under `dev`, JavaScript files written without semicolons run as they do after a build.
- Under `dev`, a TypeScript `enum` whose members are texts no longer lists each member twice.
- Under `dev`, private fields work on frozen instances and no longer show in `console.log`, a spread or
  `Reflect.ownKeys`.
- An edit now reaches classes that freeze their instances, an instance held by a static field, and a `dispose` written
  as a field.
- A new class field may read what is declared below a top-level `await`, and a function in a field keeps its name.
- Under `dev`, modules imported side by side wait for a top-level `await` at the same time, so one may wait for the
  other.
- Under `dev`, an unnamed default export is called `default`, and an unnamed default function can be called through an
  import cycle.
- In `dev`, a page's styles stand in the order a build gives them, so a `@layer` order in `app.css` and a parent's rule
  for its child's element count; swapping two CSS imports, or removing one, shows at once.
- A component's `<style>` in a page goes through the project's transform as a `.css` file does (`@import`, aliases,
  packages, PostCSS).
- CSS modules of a page are scoped by the project's own Vite, so `@value`, bare `:global`, newer syntax and a negative
  `calc()` work in `dev`.
- Addresses in a page's CSS are read by CSS's rules: brackets and escapes, `URL(`, modifiers, strings of `image-set()`,
  nothing in comments or strings.
- An edit of an image that a stylesheet shows applies live; a file saved with a byte order mark loses nothing.
- JSON with reserved words or `__proto__` as keys, and JSON imported by a computed path.
- A Svelte syntax error in a page names its line and column and shows the code.
- A package that imports a text file by attribute no longer stops the dependencies of a page from being bundled.

### Removed

- Four `timeline-trigger` properties that no standard has

## [0.0.3]

### Added

- `build`, `zip`, `sign` and `submit` work with no IDE installed (a CI runner): when no IDE is given with `--ide` or
  `INTELLIJ_SVELTE_IDE_HOME` and none is installed, the pinned WebStorm is downloaded into `~/.intellij-svelte/ides`
  (`INTELLIJ_SVELTE_IDE_CACHE` moves it), its SHA-256 checked against the one JetBrains publishes. Set
  `INTELLIJ_SVELTE_IDE_DISCOVERY=off` to skip the installed IDEs. macOS has no fetch: its IDE only ships as a disk image

### Changed

- The CLI's options are declared once: `parseArgs` and `--help` read the same table
- Off Windows the Gradle wrapper runs through `sh`; a missing JDK toolchain is fetched through Foojay, and the shell's
  own Javas (`JAVA_HOME`, `JAVA_HOME_21_X64`) are handed to Gradle

### Security

- The `vite` peer range is `^8.4.2` (was `8.x`), so no version open to CVE-2026-140097 (remote code execution through the `__vite-browser-external` virtual module, fixed in 8.3.7) satisfies it

## [0.0.2]

### Changed

- One `intellij-svelte` package on npm, instead of six `intellij-svelte-<platform>` packages: the dev servers and the
  toolchain addon of the machine's platform are downloaded from the GitHub release on their first need, with their
  checksums verified, and no install script runs. `INTELLIJ_SVELTE_BINARY_MIRROR` and `INTELLIJ_SVELTE_BINARIES_DIR`
  point the download elsewhere

### Added

- `intellij-svelte fetch` downloads them now, for a CI cache or before going offline

## [0.0.1]

Initial release.

### Added

- Write IntelliJ Platform plugins in Svelte 5 and TypeScript, shown as native Swing components, with no Kotlin to write
- Components, entrypoints (tool windows, actions, settings pages, editor features, run configurations, themes) and
  extension points, all typed so a wrong prop or attribute fails the type check
- A `dev` command that applies every edit to a running sandbox IDE, without reloading the plugin or restarting the IDE
- Web-shaped APIs (CSS, `fetch`, `localStorage`, canvas, `chrome.i18n`-style localization) for IDE features
- `intellij-svelte init`, `dev`, `zip` and `problems` commands, plus an agent-readable `API.md`
- Showcase and small example plugins under `examples/`

[Unreleased]: https://github.com/avi12/intellij-svelte/compare/v0.0.4...HEAD
[0.0.4]: https://github.com/avi12/intellij-svelte/compare/v0.0.3...v0.0.4
[0.0.3]: https://github.com/avi12/intellij-svelte/compare/v0.0.2...v0.0.3
[0.0.2]: https://github.com/avi12/intellij-svelte/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/avi12/intellij-svelte/releases/tag/v0.0.1
