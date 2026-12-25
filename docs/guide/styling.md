# Styling with CSS

CSS for the components, and the properties the engine supports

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
  and reports by file, selector and property like a `<style>`.
  `@import "./shared.css" layer(base) supports(gap: 1px) (width > 400px)` loads it under a layer, a condition or a media
  query, as a sheet of its own
- Modern CSS: native nesting (`&`, nested rules, nested `@media`), `@media` with range syntax, `and`, `or`, `not`, `@layer`,
  `:is()`, `:where()`, `:has()`, `:not()` with selector lists, `@container`, `@scope`, `aspect-ratio`, custom properties
  with `var()` fallbacks, `all` and the CSS-wide keywords on every property, `@custom-media`, `@function` with your own
  `--functions()`, `if()`, `attr()` with a type, `env()`, `sibling-index()` and `sibling-count()`, one side of a border
  (`border-left`, `border-inline-start`), and the logical properties (`padding-inline`, `margin-block`, `inline-size`...)
- Math and color: every math function (`calc()`, `min()`, `max()`, `clamp()`, `round()`, `mod()`, `rem()`, `abs()`,
  `sign()`, `sin()` to `atan2()`, `pow()`, `sqrt()`, `hypot()`, `log()`, `exp()`, `progress()`, `calc-mix()`) in any
  unit, with percentages where the property takes them, `random()` and `random-item()`, `light-dark()` for colors and
  images, and every web color: the names, `rgb()`, `hsl()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, `color()`,
  `color-mix()`, `contrast-color()`, `alpha()`, and relative colors such as `hsl(from var(--accent) h s calc(l - 10))`
- `currentcolor` is the element's own `color`, or the text color the theme gives that component when no rule sets one.
  The system colors are the IDE theme's own and follow a theme change: `Canvas` and `CanvasText` (a tool window), `Field`
  and `FieldText`, `ButtonFace`, `ButtonText` and `ButtonBorder`, `AccentColor` and `AccentColorText` (the default
  button), `LinkText`, `GrayText`, `Highlight`, `SelectedItem` and `Mark`
- A calculation is never out of range: `padding: calc(1px - 4px)` is 0 and `z-index: calc(5 / 2)` is 3. A plain
  `padding: -3px` still fails the build
- `random(1px, 8px)` draws once for each element, property and place in the value, and keeps it when the element is styled
  again; `random(--name, 1px, 8px)` shares one draw between all that use the name, and `element-scoped` or
  `property-scoped` narrow it. Each run of the IDE draws anew
- `initial` gives a property the value CSS starts from, so `background: initial` takes a button's native fill away;
  `revert` gives the native look back; a function that has nothing to give (`var(--missing)`) leaves the property `unset`
- Layout: `position` (`relative`, `absolute`, `fixed`, `sticky`) with `inset` in px, %, `calc()` or `anchor()`,
  `z-index`, `order`, `flex-wrap`, whole grids with `subgrid` and `grid-lanes`, `columns`, `float` and anchor
  positioning. `fixed` is placed in the whole surface (the tool window, dialog, popup or tab), and `sticky` holds inside
  the nearest scroll pane. An element can be placed only by an anchor of the same surface: a popup cannot name an anchor
  in the window it opened from
- `overflow: auto` and `scroll` put scroll bars on a panel, each axis on its own; the padding scrolls with the content.
  `overflow: visible` warns: Swing cuts every element at its own bounds. `overflow: hidden` with a `border-radius` cuts
  the content to the rounded corners
- Every size includes the padding and the border (`box-sizing: border-box`), also without a reset; write `content-box` for
  the web's default. The margins of stacked children add up; they do not collapse
- A width in px gives way when its panel is narrower, so nothing is cut; `min-width`, a percentage, a size by content or
  `unsafe` before an alignment keeps it. What does not fit stays at the start, where it can be seen; `unsafe center` and
  `unsafe end` let it go past both edges
- A percent height is a share of a panel whose height is not its content's: one that has a height, grows or is stretched,
  or fills the tool window
- `aspect-ratio: 16 / 9` sizes the side the style leaves out, from the one it sets or the one the layout gives, and never
  cuts the content
- `display: inline-block`, `inline-flex` and `inline-grid` put neighbours of a block panel on lines that wrap, on one
  baseline, at the side `text-align` names. `visibility: hidden` keeps the element's room, and what is visible inside it
  still shows
- `zoom` scales lengths and fonts; the native parts of a control, such as the box of a check box, keep their size.
  `content-visibility: auto`, `contain: layout`, `paint` and `style` change nothing you can see: every panel already lays
  out and paints by itself
- In a panel with `columns` a child always stays whole in one column. The lines of a label go around a `float` when the
  label wraps (`white-space: normal`) and has no width or height of its own; anything else stays one box beside the float
- `overlay` does nothing and warns: a popup is a window of its own, so let its content move before you close it
- Backgrounds, borders, shadows, masks, `clip-path`, transforms (3D too), filters and blend modes are painted by the panel
  an element is in, so they show within its bounds. A `transform` or a `clip-path` changes only the picture: the layout
  and the mouse keep the element where it is. `mix-blend-mode` and `backdrop-filter` see the backgrounds of the panels
  around the element and what its own panel painted before it. A background picture is a file of the plugin or a base64
  `data:` URI (png, jpeg, gif, bmp, svg; an SVG is drawn at the size it is shown); inputs, lists, trees and tables fill
  their own background, so put a picture on a panel around them
- `fill`, `stroke`, `stroke-width` and the like on an `SvgImage` restyle its drawing; the shapes inside it are not
  elements, so what belongs to one shape (`cx`, `d`, `marker`) is written in the SVG
- `transition` and `@keyframes` move every property. Numbers, lengths (px, percentages and `calc()` with each other),
  colors, lists, transforms, filters and gradients are blended; what has nothing between, such as a picture, flips half
  way in keyframes and at once in a transition, or half way with `allow-discrete`. `display` with `allow-discrete` keeps
  the element until its transition ends. `@starting-style` (around rules or inside one) is what an element moves from when
  it first shows, and each time `display: none` ends
- A size moves to and from `auto` with `interpolate-size: allow-keywords`; it is inherited, so set it once on the root. A
  `flex-basis` of `auto` still changes at once
- `animation-timeline: scroll()` runs an animation by how far the scroll pane around the element is scrolled, `view()` by
  how far the element is through its visible part; `scroll-timeline` and `view-timeline` name one, and `timeline-scope`
  on an element around both lets another element use the name. `animation-trigger` with `timeline-trigger` plays an
  animation as an element comes into view. No timer runs for them
- `offset-path` moves the picture of an element along a path, measured in the box of the panel it is in; like `transform`
  it changes neither the layout nor the mouse
- View transitions cannot be had: nothing here calls `document.startViewTransition()`
- `@media` features: every feature of the web, among them `width`, `height`, `aspect-ratio`, `orientation`,
  `resolution`, `prefers-color-scheme`, `prefers-reduced-motion`, `prefers-contrast`, `prefers-reduced-transparency`,
  `inverted-colors`, `forced-colors`, `hover`, `pointer` (and `any-`), `color`, `monochrome`, `color-gamut`, `scripting`,
  `update`, `display-mode`, `device-width`, `device-height`, `device-aspect-ratio`, `grid`, `overflow-block`,
  `overflow-inline`, `dynamic-range`, `video-dynamic-range`, `device-posture`, the viewport segments, and `calc()` in a
  value; `matchMedia()` reads the same evaluator. The host reports the theme, the surface size and, on connect and on
  every change, the rest (`environmentChanged`): `resolution` is the IDE's scale, `prefers-contrast` and `forced-colors`
  follow a high contrast theme (the IDE's, or Windows' own), `hover` and `pointer` are a mouse, and `color` is the
  screen's bits per channel. `prefers-reduced-motion`, `prefers-reduced-transparency` and `inverted-colors` are read from
  Windows' own switches; on macOS and Linux nothing tells them, so a query on them matches nothing and the first one
  logs a warning naming the feature
- `@container`: `container-type` (`size`, `inline-size` or `scroll-state`), `container-name` and the `container`
  shorthand make an element a container; `@container (width > 400px)` and `@container card (400px <= inline-size)` ask
  the nearest that can answer (the nearest with that name): a query on the height passes over an `inline-size`
  container. The range syntax, `and`, `or` and `not` work. `@container card { }` asks for the name alone.
  `style(--theme: warm)`, `style(--gap > 10px)` and `style(color: red)` ask the style of the nearest element (or the one
  with the name). With `container-type: scroll-state`, `scroll-state(scrollable: top)` and `scroll-state(scrolled:
  bottom)` ask a scroll pane, and `scroll-state(stuck: top)` a sticky element. The host reports the size of each
  container (only those, not every element) and the styles are resolved again when it changes; until it has, a container
  query matches nothing
- `@property --name { syntax: "<length>"; inherits: false; initial-value: 4px }` gives a custom property a value where
  nothing sets it, keeps it from inheriting, and a value its syntax does not allow leaves the property unset, with a
  warning. A custom property with an `@property` moves over a `transition` and in `@keyframes`, and takes along
  everything that reads it, children included
- `url()` names a file of the plugin, beside the stylesheet (`url("./dot.svg")`) or in `public/`
  (`url("/dot.svg")`): a build writes it into the plugin, and under `dev` an edit of the file shows at once. A path that
  names no file fails the build, saying where it looked
- `@font-face { font-family: Mine; src: url("./mine.ttf") }` loads a font of the plugin, with a `font-weight` and a
  `font-style` per file; `font-family: Mine` then uses the closest one. TrueType, OpenType, WOFF and WOFF2 files work,
  several per family with their own `unicode-range`, weight or width range. A variable font moves along its axes
  (`font-weight`, `font-width`, `font-variation-settings`) when it has TrueType outlines and ships with the plugin. A font
  whose letters are pictures, SVG drawings or gradient layers warns: ship one with flat color layers (COLR version 0)
- `:has()` takes a descendant, child or sibling selector (`.card:has(> .title)`, `.label:has(+ input)`). `@scope (.card)`
  and `@scope (.card) to (.limit)` scope the rules inside it, with `:scope` for the root; `@scope { }` starts at the root
  of the surface, `@scope to (.limit)` has only a limit, and an `@scope` may be inside a rule, where `&` is that rule, or
  inside another; the rule of the nearest root wins
- A component's `<style>` takes, as a `.css` file does, a rule in `@scope` that starts with a combinator
  (`@scope (.a) { > p { } }`) and a custom property that holds a block (`--x: { a: b }`). The editor, `svelte-check`
  and the components of a web view page read `<style>` with Svelte itself, which refuses both: write
  `:global(:scope) > p` for the first, and move the second to a `.css` file the component imports
- Units: every length unit is written in px before a property reads it, also inside `calc()`, `min()`, `max()`, `clamp()`
  and a `var()`'s value: `in`, `cm`, `mm`, `Q`, `pt`, `pc` at 96px per inch; `em`, `ex`, `ch`, `cap`, `ic`, `lh` (and the
  root's `rem`, `rex`, `rch`, `rcap`, `ric`, `rlh`) from the font size, `em` in `font-size` being the parent's and the
  IDE's 13px font when none is set (`ch`, `ex`, `cap` and `ic` read the measures of the UI's font and of the editor's,
  which is what `monospace` is; another family takes the UI font's. `lh` is the height of the element's line, and `1rem`
  on the root is its own font size); `vw`, `vh`, `vi`, `vb`, `vmin`, `vmax` (and their `s`, `l`, `d` forms, all the same
  in an IDE) from the surface (tool window, dialog, page) and `cqw`, `cqh`, `cqi`, `cqb`, `cqmin`, `cqmax` from the
  nearest container, or the surface when there is none. They are resolved again when the surface, a container or the
  font size changes. `%` stays where a property reads it, also inside a calculation (`calc(100% - 2em)`); times, angles,
  resolutions and `fr` are calculated with in the same way. A `@media` length may be in px, the absolute units or
  `em`/`rem` (13px)
- `@supports (gap: 1em)`, `not`, `and`, `or`, `selector(...)`, `at-rule(@container)`, `font-format(opentype)` and
  `font-tech(...)` ask the engine once, when the sheet is read: a declaration it applies is supported, one it does not
  (`box-decoration-break`) is not and its block is skipped without a warning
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

- Selectors: tag, `.class`, `#id`, `*`, `:root` (the root of the tool window), the states `:disabled`, `:enabled`,
  `:hover`, `:active`, `:focus`, `:focus-visible` (the same as `:focus`: an IDE shows the focus however it came),
  `:focus-within`, `:checked`, `:indeterminate`, the form pseudo-classes, `:open`, `:modal`, `:popover-open`, `:link`,
  `:default`, `:lang()`, `:dir()`, the positions `:first-child`, `:last-child`, `:only-child`, `:first-of-type`,
  `:last-of-type`, `:only-of-type`, `:empty` (no child and no text), `:nth-child()`, `:nth-last-child()`, `:nth-of-type()`
  and `:nth-last-of-type()` (`odd`, `even`, `3`, `2n+1`, and `2n of .row`), attribute tests (`[value]`,
  `[aria-selected="true"]`, `=`, `^=`, `$=`, `*=`, `~=`, `|=`, and `[name="value" i]`), escaped names (`.md\:flex`), the
  pseudo-elements below, `:not()`, and the descendant (` `), child (`>`) and sibling (`+`, `~`) combinators; an element
  is restyled when its siblings change. The cascade is by `!important`, specificity and order, and `style="..."` wins
- `:invalid` is a field with `isRequired` that is empty, a number out of its range or off its `step`, and a dialog with an
  `error` or an invalid field inside; `:user-invalid` waits until the user has changed the field and left it
- `@media`: `prefers-color-scheme`, the features above, and `width` and `height` (`(width <= 600px)`, or `min-` and `max-`) of the
  tool window or page, in CSS pixels; custom properties and `var()` work and inherit
- A component with no `display` stacks its children; the host resolves `class`, `style`, theme and size changes as they
  happen, and a window that is resized re-evaluates its `@media` rules
- A declaration the host would drop (a property such as `flow`, or a value it cannot read) fails the build, naming
  the file, the selector and the property, and under `dev` the previous version stays on screen; so does a typo in a
  declaration inside `@keyframes`. In a dependency's stylesheet, and for a vendor's own property (`-webkit-...`), it is a
  warning. A theme's `<style>` is read by the theme engine instead
- A selector nothing in an IDE can match (`:visited`) is left out of its list with a warning that says why; the others of
  the rule still apply
- Anything else (a selector such as `:visited`, an `@keyframes`) is a warning naming the file and the rule, when the
  plugin is built and when it runs, and has no effect

<!-- prettier-ignore-start -->
<!-- css-properties:start -->
| Property | Value | Effect |
| --- | --- | --- |
| `display` | block, inline, inline-block, flex, inline-flex, grid, inline-grid, flow-root, contents, list-item, table and its parts, none | block stacks children, flex lays them in a row or column, grid in columns; an inline one shares lines with its neighbours; contents leaves its box out; none hides |
| `visibility` | visible, hidden, collapse | hidden keeps the element's room; collapse gives it up in a flex panel or a table |
| `flex-direction` | row, row-reverse, column, column-reverse | the direction of a flex panel |
| `flex-wrap` | nowrap, wrap, wrap-reverse, balance | lets a flex panel break its children onto more lines (reverse stacks them from the far side, balance makes them about as long as each other) |
| `flex-flow` | a direction and a wrap | flex-direction and flex-wrap in one |
| `flex-grow` | number | the share of the spare space the child takes |
| `flex-shrink` | number | how much of a shortfall the child gives up; 0 keeps its size |
| `flex-basis` | length, %, auto, content, min-content, max-content, fit-content | the length the child grows and shrinks from |
| `flex` | number, none, auto, or grow shrink basis | the grow, the shrink and the basis in one; `flex: 1` starts from nothing, so such children end up equal |
| `order` | integer | lays children out by it, lowest first, then in markup order |
| `align-content` | start, center, end, flex-start, flex-end, stretch, space-between, space-around, space-evenly, baseline | how the lines of a wrapping panel, or the children of a block panel, share the space down it |
| `justify-content` | start, center, end, flex-start, flex-end, left, right, space-between, space-around, space-evenly, stretch | how children share the space along a panel when none of them grows |
| `align-items`, `align-self` | start, center, end, flex-start, flex-end, self-start, self-end, stretch, baseline, last baseline | where children, or this child, sit across a flex panel; `safe` or `unsafe` before a place says what happens to one that does not fit |
| `justify-items`, `justify-self` | start, center, end, left, right, self-start, self-end, stretch, baseline | where children, or this child, sit across a block panel or a grid's column |
| `place-content`, `place-items`, `place-self` | one or two alignments | the align- and the justify- property in one |
| `gap` | length, % (one or two) | the space between children |
| `row-gap` | length, % | the space between rows |
| `column-gap` | length, % | the space between columns |
| `padding` | length, % (one to four) | the space inside a panel's border; a share is of the width around it |
| `padding-top`, `padding-right`, `padding-bottom`, `padding-left`, `padding-inline-start`, `padding-inline-end`, `padding-block-start`, `padding-block-end` | length, % | padding on one side |
| `padding-inline`, `padding-block` | length, % (one or two) | padding on both sides of an axis |
| `margin` | length, %, auto (one to four) | the space around a child inside its panel; auto takes what is left, and a negative one pulls it over its neighbour |
| `margin-top`, `margin-right`, `margin-bottom`, `margin-left`, `margin-inline-start`, `margin-inline-end`, `margin-block-start`, `margin-block-end` | length, %, auto | margin on one side |
| `margin-inline`, `margin-block` | length, %, auto (one or two) | margin on both sides of an axis |
| `margin-trim` | none, block, inline, block-start, block-end, inline-start, inline-end | takes the margins off the children at those edges of the panel |
| `width`, `min-width`, `max-width`, `inline-size`, `min-inline-size`, `max-inline-size` | length, %, auto, min-content, max-content, fit-content, stretch, calc-size() | the preferred, minimum or maximum width |
| `height`, `min-height`, `max-height`, `block-size`, `min-block-size`, `max-block-size` | length, %, auto, min-content, max-content, fit-content, stretch, calc-size() | the preferred, minimum or maximum height; a share is of a panel whose height is not its content's |
| `aspect-ratio` | ratio, auto | sizes the side the style leaves out from the other one |
| `zoom` | number, %, normal | makes every length and font size of an element and what is in it that many times larger; the native parts of a control keep their size |
| `box-sizing` | border-box, content-box | whether a size includes the padding and the border; it does unless you say content-box |
| `field-sizing` | fixed, content | content makes an input as large as what is typed in it |
| `overflow`, `overflow-x`, `overflow-y`, `overflow-inline`, `overflow-block` | hidden, clip, scroll, auto | scroll and auto put scroll bars on a panel; content past the edge is cut with every value, as Swing does |
| `contain` | none, size, inline-size, layout, style, paint, content, strict | size and inline-size leave the content out of the panel's size; the others are how every panel works already |
| `content-visibility` | visible, auto, hidden | hidden leaves the content out as if there were none; auto changes nothing you can see, since what is off screen is never painted |
| `contain-intrinsic-size`, `contain-intrinsic-width`, `contain-intrinsic-height`, `contain-intrinsic-inline-size`, `contain-intrinsic-block-size` | none, length, auto length | the size a panel has in place of a content that `contain` or `content-visibility` leaves out |
| `reading-flow` | normal, source-order, flex-visual, flex-flow, grid-rows, grid-columns, grid-order | the order Tab goes through a panel's children in; normal is the IDE's own, by where they are |
| `reading-order` | integer | which child Tab reaches first, lowest first |
| `border-collapse` | separate, collapse | whether the cells of a `display: table` panel share their borders |
| `border-spacing` | length (one or two) | the space between the cells of a table |
| `caption-side` | top, bottom | the side of a table its caption stands on |
| `empty-cells` | show, hide | whether a cell with nothing in it shows its box |
| `table-layout` | auto, fixed | fixed takes the width of the columns from the first row |
| `container-type` | normal, size, inline-size, scroll-state | makes the element a container that its descendants' `@container` rules measure, or ask where it is scrolled |
| `container-name` | names, none | names the container, for `@container name (...)` |
| `container` | name / type | the name and the type of a container in one |
| `grid-template-columns`, `grid-template-rows` | tracks (px, %, fr, auto, min-content, max-content, minmax(), fit-content(), repeat() with a count, auto-fill or auto-fit), [line names], subgrid, none | the columns and the rows of a grid |
| `grid-template-areas` | quoted rows of names, none | names the cells of a grid; a name over several cells makes one area |
| `grid-template`, `grid` | rows / columns, quoted rows of names with their heights, auto-flow, none | the tracks and the areas of a grid at once |
| `grid-auto-columns`, `grid-auto-rows` | tracks | the size of the columns and rows the grid adds for children past the ones it names |
| `grid-auto-flow` | row, column, dense | whether children fill the grid row by row or column by column; dense goes back to fill holes |
| `fit-tolerance` | normal, infinite, px, % | how much longer than the shortest a lane of a display: grid-lanes panel may be and still be filled in turn |
| `grid-row`, `grid-column`, `grid-row-start`, `grid-row-end`, `grid-column-start`, `grid-column-end` | a line number (negative from the end), a line or area name, span, auto | the lines this child starts and ends at |
| `grid-area` | an area name, up to four lines, auto | puts this child on the area of that name, or on those lines |
| `position` | static, relative, absolute, fixed, sticky | relative moves the element by its offsets; absolute takes it out of the flow and places it in its panel; fixed places it in the whole tool window, dialog or page, above everything; sticky keeps it in view while its scroll pane scrolls |
| `top`, `right`, `bottom`, `left`, `inset-inline-start`, `inset-inline-end`, `inset-block-start`, `inset-block-end` | px, % (may be negative), anchor(), anchor-size(), auto | the offset from that side, for a positioned element |
| `inset`, `inset-inline`, `inset-block` | px, % (one to four), anchor(), anchor-size(), auto | several offsets at once |
| `z-index` | integer, auto | which elements paint on top; positioned elements paint over the rest |
| `columns`, `column-width`, `column-count` | a length, a number or both, auto | lays the children of a block panel out in columns, one filled after another; a child is never cut in two between columns |
| `column-height`, `column-wrap` | a length, auto; auto, nowrap, wrap | how tall the columns are, and whether those past the last one start a new row of columns |
| `column-fill` | balance, auto, balance-all | whether the columns are about as tall as each other or filled one by one to the panel's height |
| `column-span` | none, all | whether a child runs across every column |
| `float` | none, left, right, inline-start, inline-end | puts a child of a block panel at that side, with the children after it beside it |
| `clear` | none, left, right, both, inline-start, inline-end | starts a child below the floats of that side |
| `shape-outside` | none, a box, a shape such as circle(), url(), a gradient | the outline of a float that the children beside it follow |
| `shape-margin`, `shape-image-threshold` | a length, %; a number from 0 to 1 | how far they stay from the outline, and how opaque a picture is where it counts |
| `column-rule`, `row-rule`, `rule` | width style color, several with commas and repeat() | the line drawn in each gap between columns, between rows, or in both |
| `column-rule-width`, `row-rule-width`, `rule-width` | a length, thin, medium, thick, repeat() | how thick the lines in the gaps are |
| `column-rule-style`, `row-rule-style`, `rule-style` | none, hidden, solid, dashed, dotted, double, groove, ridge, inset, outset, repeat() | how the lines in the gaps are drawn |
| `column-rule-color`, `row-rule-color`, `rule-color` | color, repeat() | the color of the lines in the gaps |
| `column-rule-break`, `row-rule-break`, `rule-break` | normal, none, intersection | where the lines in the gaps are interrupted: by a child across the gap, never, or at every gap they cross |
| `column-rule-visibility-items`, `row-rule-visibility-items`, `rule-visibility-items` | normal, all, around, between | whether lines are drawn beside empty cells |
| `rule-overlap` | row-over-column, column-over-row | which lines lie on top where they cross |
| `column-rule-inset`, `row-rule-inset`, `rule-inset`, `column-rule-inset-start`, `column-rule-inset-end`, `row-rule-inset-start`, `row-rule-inset-end`, `rule-inset-start`, `rule-inset-end`, `column-rule-inset-cap`, `column-rule-inset-cap-start`, `column-rule-inset-cap-end`, `column-rule-inset-junction`, `column-rule-inset-junction-start`, `column-rule-inset-junction-end`, `row-rule-inset-cap`, `row-rule-inset-cap-start`, `row-rule-inset-cap-end`, `row-rule-inset-junction`, `row-rule-inset-junction-start`, `row-rule-inset-junction-end`, `rule-inset-cap`, `rule-inset-junction` | px, % of the gap it crosses, overlap-join | how far a line stops short of its end (below zero: goes past it), at the edge of the panel (cap) and where lines meet (junction) |
| `anchor-name` | none, --name (several with commas) | names this element, so others can be placed by it |
| `anchor-scope` | none, all, --name (several with commas) | keeps those names to the elements inside this one |
| `position-anchor` | normal, none, auto, --name | the element a positioned one is placed by; auto is the panel a ::before or ::after is in |
| `position-area` | none, one or two sides (top, bottom, left, right, center, span-right, block-start, ...) | the side of its anchor a positioned element goes to |
| `position-try-fallbacks`, `position-try` | none, flip-block, flip-inline, flip-start, flip-x, flip-y, a side, --name of a @position-try rule (several with commas) | what a positioned element that does not fit tries instead, in turn |
| `position-try-order` | normal, most-width, most-height, most-block-size, most-inline-size | whether the place with the most room is tried first |
| `position-visibility` | always, anchor-valid, anchor-visible, no-overflow | hides a positioned element whose anchor is missing or scrolled away, or that fits nowhere |
| `background-color` | color | the background, under the pictures |
| `background` | color, picture, position / size, repeat, attachment, boxes, ... | the color and the picture layers in one |
| `background-image` | none, linear-gradient(), radial-gradient(), conic-gradient(), repeating-*, url(), image-set(), cross-fade(), filter() | gradients and pictures behind the element, the first on top |
| `background-size`, `mask-size` | cover, contain, px, %, auto | the size of each picture |
| `background-position`, `mask-position` | px, %, left, center, right, top, bottom, or a side and how far from it | where each picture sits |
| `background-position-x`, `background-position-y` | px, %, a side, or a side and how far from it | where each picture sits in one direction |
| `background-repeat`, `mask-repeat` | repeat, repeat-x, repeat-y, no-repeat, round, space | how each picture tiles |
| `background-attachment` | scroll, local, fixed | whether a picture stays with its element, its content or the window it is in |
| `background-origin`, `mask-origin` | border-box, padding-box, content-box | the box each picture is placed in |
| `background-clip` | border-box, padding-box, content-box, text, border-area | how far each picture and the color reach |
| `background-blend-mode` | normal, multiply, screen, overlay, darken, lighten, color-dodge, color-burn, hard-light, soft-light, difference, exclusion, hue, saturation, color, luminosity | how each picture mixes with those below it and the color |
| `box-shadow` | none, [inset] <x> <y> [blur] [spread] [color], ... | shadows around or inside the box |
| `outline` | <width> <style> <color>, none | a line around the box that takes no room |
| `outline-width` | thin, medium, thick, px | the width of the outline |
| `outline-style` | none, auto, solid, dashed, dotted, double, groove, ridge, inset, outset | how the outline is drawn; auto is the IDE's focus ring |
| `outline-color` | color, auto | the color of the outline; the text color when unset |
| `outline-offset` | px | the space between the box and its outline, or how far inside it when negative |
| `border` | <width> <style> <color>, none | the border of every side, as `1px solid #888` |
| `border-width` | one to four of thin, medium, thick, px | the width of each side |
| `border-style` | one to four of none, hidden, solid, dashed, dotted, double, groove, ridge, inset, outset | how each side is drawn; a width alone draws a solid line |
| `border-color` | one to four colors | the color of each side, the line of a separator |
| `border-top`, `border-block-start`, `border-right`, `border-inline-end`, `border-bottom`, `border-block-end`, `border-left`, `border-inline-start`, `border-block`, `border-inline` | <width> <style> <color>, none | the border of one side or one axis |
| `border-top-width`, `border-block-start-width`, `border-right-width`, `border-inline-end-width`, `border-bottom-width`, `border-block-end-width`, `border-left-width`, `border-inline-start-width`, `border-block-width`, `border-inline-width` | thin, medium, thick, px | the width of one side, or of both sides of an axis |
| `border-top-style`, `border-block-start-style`, `border-right-style`, `border-inline-end-style`, `border-bottom-style`, `border-block-end-style`, `border-left-style`, `border-inline-start-style`, `border-block-style`, `border-inline-style` | none, hidden, solid, dashed, dotted, double, groove, ridge, inset, outset | how one side is drawn, or both sides of an axis |
| `border-top-color`, `border-block-start-color`, `border-right-color`, `border-inline-end-color`, `border-bottom-color`, `border-block-end-color`, `border-left-color`, `border-inline-start-color`, `border-block-color`, `border-inline-color` | color | the color of one side, or of both sides of an axis |
| `border-radius` | one to four of px, %, and after a / those of the other direction | how far the corners are cut |
| `border-top-left-radius`, `border-start-start-radius`, `border-top-right-radius`, `border-start-end-radius`, `border-bottom-right-radius`, `border-end-end-radius`, `border-bottom-left-radius`, `border-end-start-radius` | one or two of px, % | how far one corner is cut |
| `corner-shape` | one to four of round, squircle, bevel, scoop, notch, square, superellipse() | the curve the corners are cut along |
| `corner-top-left-shape`, `corner-start-start-shape`, `corner-top-right-shape`, `corner-start-end-shape`, `corner-bottom-right-shape`, `corner-end-end-shape`, `corner-bottom-left-shape`, `corner-end-start-shape`, `corner-top-shape`, `corner-block-start-shape`, `corner-right-shape`, `corner-inline-end-shape`, `corner-bottom-shape`, `corner-block-end-shape`, `corner-left-shape`, `corner-inline-start-shape` | round, squircle, bevel, scoop, notch, square, superellipse() | the curve of one corner, or of both corners of an edge |
| `border-shape` | none, one or two of inset(), xywh(), rect(), circle(), ellipse(), polygon(), path(), shape() | the outline the border follows, or the two it fills the space between |
| `border-image` | <picture> <slice> / <width> / <outset> <repeat> | a picture cut in nine and drawn in place of the border |
| `border-image-source` | none, url(), a gradient | the picture |
| `border-image-slice` | one to four numbers or %, fill | where the picture is cut |
| `border-image-width` | one to four of a number, px, %, auto | how wide its edges are drawn |
| `border-image-outset` | one to four numbers or px | how far beyond the box it reaches |
| `border-image-repeat` | one or two of stretch, repeat, round, space | how its edges fill their sides |
| `transform` | none, translate(), scale(), rotate(), skew(), matrix(), perspective() and their X, Y, Z and 3d forms | moves, sizes and turns what is painted; the layout and clicks stay where the element is |
| `translate` | none, <x> [y] [z] | moves what is painted |
| `rotate` | none, angle, x, y or z and an angle, three numbers and an angle | turns what is painted, in the plane or around an axis |
| `scale` | none, <x> [y] [z] | grows or shrinks what is painted |
| `transform-origin` | px, %, left, center, right, top, bottom, and a length for the depth | the point a transform holds still; the center when unset |
| `transform-box` | border-box, content-box, fill-box, stroke-box, view-box | the box the origin and the shares of a transform are measured in |
| `transform-style` | flat, preserve-3d | whether what is inside turns with the element in one space |
| `perspective` | none, px | how far the eye is from what is inside: nearer makes a turn steeper |
| `perspective-origin` | px, %, left, center, right, top, bottom | the point the eye looks at |
| `backface-visibility` | visible, hidden | whether the element shows when it is turned away |
| `filter` | none, blur(), brightness(), contrast(), drop-shadow(), grayscale(), hue-rotate(), invert(), opacity(), saturate(), sepia() | changes the picture of the element and everything in it |
| `backdrop-filter` | the functions of filter | changes what shows through the element: the backgrounds of the panels around it and what its panel painted before it |
| `opacity` | 0 to 1, % | fades the element and everything in it |
| `mix-blend-mode` | the modes of background-blend-mode, plus-lighter, plus-darker | how the element mixes with the backgrounds of the panels around it and what its panel painted before it |
| `isolation` | auto, isolate | isolate keeps what is inside from mixing with what is behind |
| `clip-path` | none, inset(), xywh(), rect(), circle(), ellipse(), polygon(), path(), shape(), a box | the outline the element is cut along; clicks stay where the element is |
| `clip` | auto, rect(<top>, <right>, <bottom>, <left>) | the older form of clip-path, for position: absolute alone |
| `mask` | <picture> <position> / <size> <repeat> <boxes> <composite> <mode>, ... | pictures that say how much of the element shows |
| `mask-image` | none, url(), a gradient, ... | the pictures, the first on top |
| `mask-clip` | border-box, padding-box, content-box, no-clip | how far each picture reaches |
| `mask-composite` | add, subtract, intersect, exclude | how a picture is put together with those below it |
| `mask-mode` | match-source, alpha, luminance | whether a picture's opacity or its lightness counts |
| `mask-border`, `mask-border-source`, `mask-border-slice`, `mask-border-width`, `mask-border-outset`, `mask-border-repeat` | as border-image | a picture cut in nine that masks the element |
| `mask-border-mode` | alpha, luminance | whether that picture's opacity or its lightness counts |
| `object-fit` | fill, contain, cover, none, scale-down | how an SvgImage fills its box |
| `object-position` | px, %, left, center, right, top, bottom, or a side and how far from it | where in its box the picture sits |
| `object-view-box` | none, inset(), xywh(), rect() | the part of the picture that is shown |
| `image-rendering` | auto, smooth, crisp-edges, pixelated | whether an enlarged picture is smoothed or shows its pixels |
| `image-orientation` | from-image, none | whether a photo is turned as the camera noted |
| `fill`, `stroke`, `stroke-color` | none, color | the color inside the shapes of an SvgImage, and of their lines, where the SVG does not say |
| `fill-opacity`, `stroke-opacity` | 0 to 1, % | how much of each shows |
| `fill-rule` | nonzero, evenodd | what of a shape that crosses itself is inside |
| `stroke-width`, `stroke-dashoffset` | number, px, % | the width of the lines, and where in their dashes they begin |
| `stroke-linecap` | butt, round, square | how a line ends |
| `stroke-linejoin` | miter, round, bevel | how two lines meet |
| `stroke-miterlimit` | number of 1 or more | how long the point of a sharp corner may be |
| `stroke-dasharray` | none, numbers, px, % | the lengths of the dashes and the gaps |
| `paint-order` | normal, fill, stroke, markers | which of the two is painted first |
| `color` | color, currentColor | the text color |
| `font-weight` | normal, bold, bolder, lighter, number | the face of the family nearest to the weight; without one, bold is drawn from 600 |
| `font-size` | length, %, xx-small to xxx-large, larger, smaller | the text size; `medium` is the IDE's own 13px |
| `font-style` | normal, italic, oblique [angle] | the italic face, or the upright letters leaning by the angle |
| `font-family` | family names, generic families | the first family that is installed or that an `@font-face` names; `system-ui` is the IDE's font and `monospace` the editor's |
| `font` | [style] [weight] [width] <size>[/<line height>] <families>, caption, icon, menu, message-box, small-caption, status-bar | the longhands in one, or a font of the IDE itself |
| `font-width`, `font-stretch` | normal, condensed, expanded and their steps, % | the narrower or wider face of the family, where it has one |
| `font-size-adjust` | none, [metric] number, [metric] from-font | the size at which the letters of any font are as tall (or wide) as asked |
| `font-synthesis` | none, weight, style, small-caps, position | what may be drawn from another face when the font has none of its own |
| `font-synthesis-weight`, `font-synthesis-style`, `font-synthesis-small-caps`, `font-synthesis-position` | auto, none | the same, one at a time |
| `font-variant` | normal, none, words of the properties below | the `font-variant-*` properties in one |
| `font-variant-ligatures` | normal, none, common-ligatures, discretionary-ligatures, historical-ligatures, contextual and their `no-` forms | which letters join into one |
| `font-variant-caps` | normal, small-caps, all-small-caps, petite-caps, all-petite-caps, unicase, titling-caps | small capitals, drawn from the large ones when the font has none |
| `font-variant-numeric` | normal, lining-nums, oldstyle-nums, proportional-nums, tabular-nums, diagonal-fractions, stacked-fractions, ordinal, slashed-zero | how the font writes digits |
| `font-variant-east-asian` | normal, jis78, jis83, jis90, jis04, simplified, traditional, full-width, proportional-width, ruby | which East Asian forms the font uses |
| `font-variant-alternates` | normal, historical-forms, stylistic(), styleset(), character-variant(), swash(), ornaments(), annotation() | other forms of the letters, by the names of `@font-feature-values` |
| `font-variant-position` | normal, sub, super | the font's own subscript and superscript letters, or smaller ones raised or lowered |
| `font-variant-emoji` | normal, text, emoji, unicode | whether a symbol that has both is an emoji or a letter |
| `font-feature-settings` | normal, "tag" [number, on, off], ... | the OpenType features of the font by their tags |
| `font-variation-settings` | normal, "tag" number, ... | the axes of a variable font that an `@font-face` ships |
| `font-kerning` | auto, normal, none | whether pairs of letters move closer; `auto` is what the IDE does |
| `font-optical-sizing` | auto, none | whether a variable font with an optical size follows the text size |
| `font-palette` | normal, light, dark, --name | the colors of a color font that an `@font-face` ships, or those of `@font-palette-values` |
| `text-rendering` | auto, optimizeSpeed, optimizeLegibility, geometricPrecision | whether kerning and ligatures are used, and whether letters sit on whole pixels |
| `letter-spacing` | normal, length | the space between letters |
| `word-spacing` | normal, length | wider or narrower spaces between words, on the same components as `text-transform` |
| `line-height` | normal, number, %, length | the height of a line of text, on labels, links, buttons, check boxes and the text inputs |
| `text-transform` | none, uppercase, lowercase, capitalize, full-width, full-size-kana, math-auto | the letters the text of a label, a link, a button, a check box or a radio is shown in; the value stays as written |
| `text-indent` | length, %, with hanging or each-line | the space before the first line, or before every other line |
| `tab-size` | number, length | how wide a tab is |
| `text-shadow` | none, <x> <y> [blur] [color], ... | shadows behind the text of a label, a link, a check box or a radio |
| `white-space` | normal, nowrap, pre, pre-wrap, pre-line, break-spaces | what spaces and line breaks do; a label is one line until it asks for `normal` or another keyword that wraps |
| `white-space-collapse` | collapse, preserve, preserve-breaks, preserve-spaces, break-spaces | whether runs of spaces and line breaks are kept |
| `white-space-trim` | none, discard-before, discard-after, discard-inner | the spaces at the ends of the text |
| `text-wrap` | wrap, nowrap, balance, pretty, stable | whether the text wraps and how its lines are filled |
| `text-wrap-mode` | wrap, nowrap | whether the text wraps |
| `text-wrap-style` | auto, balance, pretty, stable | lines of even width, or no last line of one short word |
| `overflow-wrap`, `word-wrap` | normal, break-word, anywhere | whether a word longer than the line breaks |
| `word-break` | normal, break-all, keep-all, break-word | where a word may break |
| `line-break` | auto, loose, normal, strict, anywhere | the rules of East Asian line breaks |
| `hyphens` | manual, none, auto | a line may break at the soft hyphens of the text; the IDE ships no hyphenation dictionary, so `auto` does the same |
| `hyphenate-character` | auto, string | what is shown where a word is broken |
| `hyphenate-limit-chars` | auto, one to three numbers | the shortest word that is broken, and the fewest letters before and after the break |
| `hyphenate-limit-lines` | no-limit, number | how many lines in a row may end in a broken word |
| `text-overflow` | clip, ellipsis, string, two of them | what is shown where a line is cut; a component cuts with an ellipsis by itself |
| `line-clamp`, `-webkit-line-clamp` | none, number | the most lines shown, the last one cut with an ellipsis |
| `text-align` | start, center, end, left, right, justify, match-parent | where the text sits in a label, a link, a button, a check box or a one-line input |
| `text-align-last` | auto, start, end, left, right, center, justify | where the last line of a wrapped text sits |
| `text-justify` | auto, none, inter-word, inter-character | which gaps grow in a justified line |
| `vertical-align` | baseline, top, middle, bottom, text-top, text-bottom, sub, super, length, % | where the text sits in a box taller than it, or how far it is raised |
| `baseline-shift` | sub, super, length, % | how far the text is raised |
| `text-box` | normal, trim-start, trim-end, trim-both, with an edge | the room above the capitals and below the baseline taken off |
| `text-box-trim` | none, trim-start, trim-end, trim-both | which end of the text is trimmed |
| `text-box-edge` | auto, text, cap, ex, alphabetic | what it is trimmed to |
| `hanging-punctuation` | none, first, last, force-end, allow-end | punctuation that hangs outside the lines, in the padding |
| `text-autospace` | normal, auto, no-autospace, ideograph-alpha, ideograph-numeric, insert | the gap between ideographs and the letters and digits beside them |
| `text-spacing-trim` | normal, space-all, space-first, trim-start | the empty half of full-width punctuation |
| `text-fit` | none, grow, shrink, with a target and a limit | letters that grow or shrink until the text fills its box |
| `text-size-adjust`, `-webkit-text-size-adjust` | auto, none, % | nothing, as in a desktop browser: only a phone enlarges text by itself |
| `text-decoration` | the line, style, color and thickness | a line under, over or through the text of a link, a label, a button, a check box or a text input; on a panel, of the labels, links, check boxes and radios in it |
| `text-decoration-line` | none, underline, overline, line-through, spelling-error, grammar-error | which lines; the two errors are the IDE's own marks |
| `text-decoration-style` | solid, double, dotted, dashed, wavy | how the lines are drawn |
| `text-decoration-color` | color | their color |
| `text-decoration-thickness` | auto, from-font, length, % | how thick they are |
| `text-decoration-inset` | auto, one or two lengths | how much shorter they are than the text |
| `text-decoration-skip-ink` | auto, none, all | whether they leave a gap where a letter crosses them |
| `text-underline-offset` | auto, length, % | how far the underline is below the text |
| `text-underline-position` | auto, from-font, under, left, right | which place the underline starts from |
| `text-emphasis` | a mark and a color | `text-emphasis-style` and `text-emphasis-color` in one |
| `text-emphasis-style` | none, filled or open, with dot, circle, double-circle, triangle or sesame, string | a mark beside every character |
| `text-emphasis-color`, `-webkit-text-stroke-color` | color | its color |
| `text-emphasis-position` | auto, over or under, with right or left | the side it is on |
| `-webkit-text-fill-color` | color | the color that fills the letters |
| `-webkit-text-stroke` | <width> <color> | a line around every letter |
| `-webkit-text-stroke-width` | length, thin, medium, thick | its width |
| `direction` | ltr, rtl | which way the text and the children of a panel run |
| `unicode-bidi` | normal, embed, isolate, bidi-override, isolate-override, plaintext | how letters of the two directions are ordered |
| `writing-mode` | horizontal-tb, vertical-rl, vertical-lr, sideways-rl, sideways-lr | a label, a link, a button, a check box or a radio whose text runs down or up |
| `text-orientation` | mixed, upright, sideways | whether the letters of a vertical text stand |
| `glyph-orientation-vertical` | auto, 0, 90 | the first name of `text-orientation` |
| `text-combine-upright` | none, all | a vertical text set in the square of one letter |
| `content` | strings, attr(name), counter(), counters(), quotes, url(), gradients, none, / alternative text | the generated content of a `::before`, an `::after` or a `::marker` |
| `quotes` | auto, none, pairs of strings | what `open-quote` and `close-quote` write at each depth |
| `counter-reset` | none, names with numbers, reversed(name) | counters that start at an element |
| `counter-increment` | none, names with numbers | counters that go on at an element |
| `counter-set` | none, names with numbers | counters given a value at an element |
| `list-style` | type, position, picture | the three below in one |
| `list-style-type` | none, a counter style, a string, symbols() | the mark of an element with `display: list-item` |
| `list-style-position` | inside, outside | whether the mark is in the text or before the box |
| `list-style-image` | none, url(), gradients | a picture in place of the mark |
| `break-before` | auto, avoid, column | in a panel with columns, whether a child starts a new one or stays with the child before it |
| `break-after` | auto, avoid, column | the same for the child after it |
| `break-inside` | auto, avoid | nothing more: a component is never cut between two columns |
| `initial-letter` | normal, lines, lines it sinks | how tall `::first-letter` is, and how many lines it goes down |
| `transition` | <property> <time> [easing] [delay] [allow-discrete], ..., none | moves a change of any property over the time, run by the host: numbers, lengths, colors, lists and transforms are blended, and what cannot be blended changes at once (with `allow-discrete`, half way, and `display` as the web does); a change back takes only the time it was under way; a reveal opens and closes by its height |
| `transition-property` | property names, custom properties, all, none | what the transition moves; a custom property moves with an `@property` that says its type |
| `transition-duration` | times | how long each takes |
| `transition-timing-function` | easings: a keyword, cubic-bezier(), steps(), linear() | the curve each follows |
| `transition-delay`, `animation-delay` | times | how long each waits; a negative one starts part way through |
| `transition-behavior` | normal, allow-discrete | whether what cannot be blended waits for its transition too |
| `interpolate-size` | numeric-only, allow-keywords | whether a size moves to and from `auto`; inherited, so set it on the root |
| `animation` | <name> <time> [easing] [delay] [count] [direction] [fill] [play state], ..., none | runs the `@keyframes` rule of each name, run by the host; a later one of a list wins |
| `animation-name` | `@keyframes` names, none | the names of the animations |
| `animation-duration` | times, auto | how long one run of each takes |
| `animation-timing-function` | easings: a keyword, cubic-bezier(), steps(), linear() | the curve between two keyframes; a keyframe may set its own |
| `animation-iteration-count` | numbers, infinite | how many times each runs |
| `animation-direction` | normal, reverse, alternate, alternate-reverse | which way each run goes |
| `animation-fill-mode` | none, forwards, backwards, both | whether the first and the last keyframe hold outside the run |
| `animation-play-state` | running, paused | stops each where it is, and goes on from there |
| `animation-composition` | replace, add, accumulate | whether a keyframe's value replaces the style's own or is added to it |
| `animation-timeline` | auto, none, a `--name`, scroll([nearest, root, self] [axis]), view([axis] [inset]) | drives each animation by how far a scroll pane (or a list or a text area that scrolls) is scrolled, or by how far the element is through the visible part of one, in place of time |
| `animation-range` | [normal, length, percentage, or cover, contain, entry, exit, entry-crossing, exit-crossing, scroll with one] twice | the part of the timeline each animation runs over |
| `animation-range-start`, `animation-range-end` | normal, length, percentage, or a part of the timeline with one | one end of the animation range |
| `scroll-timeline` | <--name> [axis], none | names the scrolling of this element, for an `animation-timeline` in it |
| `view-timeline` | <--name> [axis] [inset], none | names how far this element is through the visible part of its scroll pane, for an `animation-timeline` in it |
| `scroll-timeline-name`, `view-timeline-name`, `timeline-trigger-name` | `--name`s, none | the name alone |
| `scroll-timeline-axis`, `view-timeline-axis` | block, inline, x, y | the axis alone |
| `view-timeline-inset` | auto, one or two lengths or percentages | takes the ends of the visible part in by this much |
| `timeline-scope`, `trigger-scope` | `--name`s, all, none | lets every element in this one use a name that one of them gives |
| `animation-trigger` | <--name> <action> [action], ..., none | holds each animation until its trigger turns on: play, play-once, play-forwards, play-backwards, pause, reset, replay, none, first for turning on and then for turning off |
| `timeline-trigger` | <--name> <timeline> [range] [/ range], ..., none | a trigger that turns on while the timeline is in the first range, and off when it leaves the second |
| `timeline-trigger-source` | a timeline, as `animation-timeline` takes it | the timeline the trigger watches |
| `timeline-trigger-activation-range`, `timeline-trigger-activation-range-start`, `timeline-trigger-activation-range-end` | as `animation-range` takes it | where the trigger turns on |
| `timeline-trigger-active-range`, `timeline-trigger-active-range-start`, `timeline-trigger-active-range-end` | as `animation-range` takes it, auto | where the trigger stays on |
| `will-change` | auto, scroll-position, contents, property names | accepted, and does nothing: it is a hint, and the host has nothing to get ready before something moves |
| `offset-path` | none, path(), shape(), circle() and the other shapes, ray(), a box | a way the element moves along, painted there as a transform is: its layout stays |
| `offset-distance` | length, percentage | how far along the way the element is; animate it to move the element |
| `offset-rotate` | auto, reverse, an angle, auto or reverse with one | turns the element with the way, or by a fixed angle |
| `offset-anchor` | auto, a position | the point of the element that sits on the way, its transform origin for auto |
| `offset-position` | normal, auto, a position | where a ray(), a circle() or an ellipse() with no place of its own starts |
| `offset` | [position] <path> [distance] [rotate] [/ anchor] | all of the way in one |
| `accent-color` | auto, color | the fill of a progress bar, the mark of a check box and a radio, the filled part of a slider, the selected row of a combo box |
| `appearance` | auto, none, base-select | none takes the native look off a button, an input, a check box, a radio, a combo box or a progress bar, so only the stylesheet draws it; base-select does too and keeps the arrow of a combo box |
| `caret-color` | auto, color | the text cursor of a text input |
| `caret-shape` | auto, bar, block, underscore | the shape of the text cursor |
| `caret-animation` | auto, manual | manual keeps the text cursor from blinking |
| `caret` | auto, color, bar, block, underscore, manual | the color, the shape and the blinking of the text cursor at once |
| `color-scheme` | normal, light, dark, only | which side of light-dark() the element and what is in it take, and which colors its controls have, whatever theme the IDE has; light dark follows the IDE, as normal does |
| `cursor` | auto, default, none, context-menu, help, pointer, progress, wait, cell, crosshair, text, vertical-text, alias, copy, move, no-drop, not-allowed, grab, grabbing, all-scroll, col-resize, row-resize, n-resize, e-resize, s-resize, w-resize, ne-resize, nw-resize, se-resize, sw-resize, ew-resize, ns-resize, nesw-resize, nwse-resize, zoom-in, zoom-out, url(), inherit | the mouse cursor over the component (auto is the cursor of its kind: an arrow, a hand over a link); url() takes a picture and the point of it that clicks, with keywords after it to fall back to |
| `pointer-events` | auto, none | none lets clicks, hovering and the wheel through to what is under the element; the values for SVG shapes mean auto here |
| `user-select` | auto, text, none, all | text lets the user select a label's text and copy it, all selects it whole with one click; auto is the IDE's way: inputs and HTML can be selected, labels cannot |
| `interactivity` | auto, inert | inert keeps the pointer and the keyboard off the element and everything in it |
| `touch-action` | auto, none, manipulation, pan-x, pan-y, pan-left, pan-right, pan-up, pan-down, pinch-zoom | the ways a finger on a touch screen may scroll from the element |
| `resize` | none, both, horizontal, vertical, inline, block | lets the user drag the bottom right corner of the element to size it |
| `window-drag` | none, move | move lets the user drag the dialog, popup or window by the element |
| `frame-sizing` | auto, content-height, content-width, content-block-size, content-inline-size | makes a web view as tall or as wide as the page in it |
| `ime-mode` | auto, normal, active, inactive, disabled | whether the input method for languages such as Japanese is on when the input gets the keyboard |
| `speak-as` | normal, spell-out, digits, literal-punctuation, no-punctuation | how a screen reader says the text: letter by letter, digit by digit, with or without its punctuation |
| `interest-delay-start`, `interest-delay-end` | normal, ms or s | how long the pointer rests before the tooltip shows, and how long it stays after the pointer left |
| `interest-delay` | normal, ms or s (one or two) | the two delays of a tooltip at once |
| `scrollbar-color` | auto, color | the thumb and the track of the scroll bars, as `<thumb> <track>` |
| `scrollbar-width` | auto, thin, none | thin makes the scroll bars narrow, none hides them |
| `scrollbar-gutter` | auto, stable, both-edges | stable keeps the room of the scroll bar free while nothing scrolls; stable both-edges leaves as much on the other side |
| `scroll-behavior` | auto, smooth | smooth glides to where scrollTo() and a snap go |
| `scroll-axis-lock` | auto, none | none lets a touchpad scroll down and across at the same time |
| `overscroll-behavior`, `overscroll-behavior-x`, `overscroll-behavior-y`, `overscroll-behavior-inline`, `overscroll-behavior-block` | auto, contain, none | contain and none keep the wheel from scrolling what is around once the end is reached |
| `overflow-anchor` | auto, none | auto keeps what the user looks at in place when something above it grows; none leaves an element out of that, or a whole scroll pane |
| `scroll-initial-target` | none, nearest | nearest opens the scroll pane at this element |
| `scroll-snap-type` | none, x, y, inline, block, both, mandatory, proximity | scrolling comes to rest at the elements that have a scroll-snap-align: always, or when one is near |
| `scroll-snap-align` | none, start, center, end | which edge of the element comes to rest at that edge of the scroll pane, down and then across |
| `scroll-snap-stop` | normal, always | always stops at this element however hard the user scrolls |
| `scroll-margin`, `scroll-margin-top`, `scroll-margin-right`, `scroll-margin-bottom`, `scroll-margin-left`, `scroll-margin-block`, `scroll-margin-inline`, `scroll-margin-block-start`, `scroll-margin-block-end`, `scroll-margin-inline-start`, `scroll-margin-inline-end` | px (may be negative) | the room kept around the element when it is scrolled to: by a snap, by the keyboard focus or as the initial target |
| `scroll-padding`, `scroll-padding-top`, `scroll-padding-right`, `scroll-padding-bottom`, `scroll-padding-left`, `scroll-padding-block`, `scroll-padding-inline`, `scroll-padding-block-start`, `scroll-padding-block-end`, `scroll-padding-inline-start`, `scroll-padding-inline-end` | auto, px, % | the room at the edges of the scroll pane that an element scrolled to stays out of |
| `print-color-adjust`, `color-adjust` | economy, exact | nothing to see: a screen always shows the colors you wrote, and an IDE prints no page |
| `forced-color-adjust` | auto, none, preserve-parent-color | nothing to see: the IDE never puts its own colors in place of yours, whatever theme it has |
| `dynamic-range-limit` | standard, no-limit, constrained | nothing to see: an IDE draws in the standard range, so no picture is ever brighter than the limit |
| `all` | initial, inherit, unset, revert, revert-layer, revert-rule | sets every property of the element at once, but not its custom properties: `all: unset` takes a component's native look away |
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
- `::before`, `::after` and `::marker` generate `content`: strings, `attr()`, `counter()`, `counters()`, quotes, `url()`
  and gradients, with an alternative text after a slash. On a `panel` each is a box of its own; on a `label`, `link`,
  `button`, `check-box` or `radio` it joins the text and reads the look of letters (color, font, decoration, stroke), not
  a size, a border or a margin. A picture alone as the `content` of such a component takes the place of its text
- `::backdrop` (`background-color`, on `dialog` and `popup`), `::checkmark` (`color`, on `check-box`), `::picker(select)`
  (`background-color`, `color`) and `::picker-icon` (`color`, `display: none`), both on `combo-box`
- A property reads only on the components that have it, and a rule that names another is a warning naming the rule
- A component keeps its native look wherever nothing is set. `color` or `background-color` alone keeps the native
  outline; `border`, `border-radius` or `border: none` replaces it (the radius rounds the outline and the background), and `padding` beside a native outline is a minimum

| Properties                                                                                                | Components                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `color`, `background-color`, `font`, `font-*`, `letter-spacing`, `cursor`                                 | every component that shows text; the font ones and `color` inherit, and so do `text-align`, `white-space`, `direction`, `writing-mode` and the other text properties, as on the web; buttons, combo boxes and inputs keep their own `text-align`, and a `text-area` its own wrapping |
| `border`, `border-width`, `border-color`, `border-radius`, `border-style`, the four sides, `corner-shape` | `panel`, `button`, `label`, `link`, `check-box`, `switch`, `radio`, `combo-box`, `list`, `tree`, `table`, `scroll-pane`, `tabs`, `slider`, `progress-bar`, `html-pane`, `svg-image`, the text inputs and `search-field`; `border-color` is also the line of a `separator`            |
| `text-align`                                                                                              | `label`, `link`, `button`, `check-box`, `radio`, `text-field`, `password-field`, `number-field`, `search-field`                                                                                                                                                                      |
| `text-decoration`                                                                                         | the same, `text-area`, and `panel` for the labels, links, check boxes and radios in it                                                                                                                                                                                               |
| `white-space`, `text-wrap`, `overflow-wrap`, `word-break`, `line-clamp`, `text-overflow`                  | `label`, `link`, `button`, `check-box`, `radio`; a `text-area` reads the wrapping ones                                                                                                                                                                                               |
| `caret-color`, `caret`, `caret-shape`, `caret-animation`, `ime-mode`, `::placeholder`                     | `text-field`, `password-field`, `number-field`, `text-area`, `search-field`                                                                                                                                                                                                          |
| `::selection`                                                                                             | the text inputs, `list`, `table`                                                                                                                                                                                                                                                     |
| `accent-color`                                                                                            | `progress-bar`, `check-box`, `radio`, `slider`, `combo-box` (the highlighted row); it inherits                                                                                                                                                                                       |
| `scrollbar-color`, `scrollbar-width`                                                                      | `scroll-pane`, `list`, `tree`, `table`, `text-area` and a panel with `overflow: auto`; `scrollbar-color` inherits                                                                                                                                                                    |

The host paints or writes what Swing has no setting for:

- `opacity`, `box-shadow`, `outline`, `text-shadow`, `border-image`, `mask`, `clip-path`, `filter`, `backdrop-filter`,
  `mix-blend-mode` and transforms are painted by the panel the element is in, so a shadow or an outline shows within
  that panel: give it `padding` for the room
- `text-transform` and `word-spacing` change only what is shown: the value your code reads stays as written
- `line-height` sizes the box of a one-line component and every line of a `text-area`; `text-indent` indents the first
  line of a text, with `hanging` and `each-line`
- A label is one line and ends in an ellipsis until its style asks for lines: `white-space: normal`, `text-wrap: balance`
  or `line-clamp: 2`
- `hyphens: auto` breaks only at soft hyphens (`&shy;`), as a browser does without the dictionary of a language
- `text-size-adjust` changes nothing, as in a desktop browser: only a phone enlarges text by itself
- In a panel with columns `break-before: column` starts a new one and `avoid` keeps a child with the one before it; a
  component is never cut in two

Where Swing cannot do one on a component, it warns and says why:

- `text-transform`, `word-spacing`: not on the text inputs (the shown text is the value), nor on `list`, `tree`,
  `table`, `combo-box`, `tabs` and `html-pane`, which draw their own text
- `text-shadow`: on `label`, `link`, `check-box` and `radio`; a `button` or an input paints its background and text
  together, so nothing can go between them
- `text-indent`: not on a `text-area` (only the first line would need it)
- `line-height`: not on `list`, `tree`, `table`, `combo-box`, `tabs` and `html-pane`, which size their own rows
- `opacity`, `box-shadow`, `outline`: not on `tab`, `popup`, `tooltip` and `dialog` themselves (style an element inside),
  and no `opacity` on a `web-view` (set it in the page)
- `text-align` on a `text-area`: a plain text area lays every line out from the start
- `::selection` on a `tree`: the IDE's theme paints a tree's selected row

- The mouse cursor follows the component's kind (an arrow on panels and buttons, a hand on a `link`, the text cursor on the text inputs, so nothing inherits an editor's I-beam); `button { cursor: pointer }` overrides it, as on the web. Every `cursor` keyword works, and `url()` takes a png, jpeg, gif, bmp or svg with the point that clicks: `cursor: url("pen.svg") 2 14, crosshair`. End the list with a keyword
- Scroll snapping, `scroll-padding`, `overscroll-behavior`, `scroll-behavior` and `scrollbar-gutter` go on what scrolls: a
  scroll pane, a panel with `overflow: auto`, a list, a tree, a table or a text area. `scroll-snap-type` is only for the
  first two. `scroll-margin`, `scroll-snap-align` and `scroll-initial-target` go on what is inside
- `overflow-anchor: auto` keeps what the user looks at in place when something above it grows. Unlike on the web it is
  off until a stylesheet asks for it
- `color-scheme: dark` on an element makes `light-dark()` and the system colors in it take their dark side, whatever
  theme the IDE has, and gives labels, buttons, inputs and lists their dark colors. Switches, sliders, tabs and scroll
  bars keep the IDE's theme
- `user-select: text` makes a label's text selectable; `auto` is the IDE's way, where inputs and HTML can be selected and
  labels cannot
- `interactivity: inert` keeps the pointer and the keyboard out of an element; a screen reader still finds it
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

### What of the web's CSS works

[CSS support](../css-support.md) says what of the web's CSS works, feature by feature, and why not where it does not.
[JavaScript support](../javascript-support.md) does the same for JavaScript
