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
| `flex-shrink` | number | how much of a shortfall the child gives up; 0 keeps its size |
| `flex` | number, none, auto, or grow shrink basis | the grow and shrink of the shorthand (basis 0 or auto) |
| `gap` | px (one or two) | the space between children |
| `row-gap` | px | the space between rows |
| `column-gap` | px | the space between columns |
| `flex-wrap` | nowrap, wrap, wrap-reverse | lets a flex panel break its children onto more lines (reverse stacks them from the far side) |
| `flex-flow` | a direction and a wrap | flex-direction and flex-wrap in one |
| `order` | integer | lays children out by it, lowest first, then in markup order |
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
| `container-type` | normal, size, inline-size | makes the element a container that its descendants' `@container` rules measure |
| `container-name` | names, none | names the container, for `@container name (...)` |
| `container` | name / type | the name and the type of a container in one |
| `aspect-ratio` | ratio, auto | sizes the other side from a width or a height in px (a box with neither is warned) |
| `grid-template-columns` | fr, auto, repeat() | the columns of a grid, by their share of the width |
| `grid-template-rows` | fr, auto, repeat() | the rows of a grid, by their share of the height |
| `grid-template-areas` | quoted rows of names, none | names the cells of a grid; a name over several cells makes one area |
| `grid-area` | a name, auto | puts this child on the area of that name, across all its cells |
| `position` | static, relative, absolute | relative moves the element by its offsets; absolute takes it out of the flow and places it in its panel |
| `top`, `right`, `bottom`, `left`, `inset-inline-start`, `inset-inline-end`, `inset-block-start`, `inset-block-end` | px (may be negative), auto | the offset from that side, for a positioned element |
| `inset`, `inset-inline`, `inset-block` | px (one to four), auto | several offsets at once |
| `z-index` | integer, auto | which elements paint on top; positioned elements paint over the rest |
| `background-color` | color | the background, painted opaque |
| `background` | color, image, position / size, repeat, ... | the color and the picture layers in one |
| `background-image` | none, linear-gradient(), radial-gradient(), conic-gradient(), repeating-*, url() | gradients and pictures behind the element, the first on top |
| `background-size` | cover, contain, px, %, auto | the size of each picture |
| `background-position` | px, %, left, center, right, top, bottom | where each picture sits |
| `background-repeat` | repeat, repeat-x, repeat-y, no-repeat | how each picture tiles |
| `box-shadow` | none, [inset] <x> <y> [blur] [spread] [color], ... | shadows around or inside the box |
| `outline` | <width> <style> <color>, none | a line around the box that takes no room |
| `outline-width` | px | the width of the outline |
| `outline-style` | none, solid, dashed, dotted | how the outline is drawn |
| `outline-color` | color | the color of the outline; the text color when unset |
| `outline-offset` | px | the space between the box and its outline |
| `border` | px, solid, none, color | the width and color of the outline, as `1px solid #888` |
| `border-width` | px | the outline's width |
| `border-color` | color | the outline's color, the line of a separator |
| `border-top`, `border-block-start`, `border-right`, `border-inline-end`, `border-bottom`, `border-block-end`, `border-left`, `border-inline-start`, `border-block`, `border-inline` | <width> <style> <color>, none | the border of one side or one axis, drawn straight (no radius) |
| `border-top-width`, `border-block-start-width`, `border-right-width`, `border-inline-end-width`, `border-bottom-width`, `border-block-end-width`, `border-left-width`, `border-inline-start-width` | px | the width of one side of the border |
| `border-top-color`, `border-block-start-color`, `border-right-color`, `border-inline-end-color`, `border-bottom-color`, `border-block-end-color`, `border-left-color`, `border-inline-start-color` | color | the color of one side of the border |
| `border-radius` | px | the corner radius of the outline and the background |
| `transform` | none, translate(), scale(), rotate(), skew(), matrix() | moves, sizes and turns what is painted; the layout and clicks stay where the element is |
| `translate` | none, <x> [y] | moves what is painted |
| `rotate` | none, angle | turns what is painted |
| `scale` | none, <x> [y] | grows or shrinks what is painted |
| `transform-origin` | px, %, left, center, right, top, bottom | the point a transform holds still; the center when unset |
| `filter` | none, blur(), brightness(), contrast(), drop-shadow(), grayscale(), hue-rotate(), invert(), opacity(), saturate(), sepia() | changes the picture of the element and everything in it |
| `opacity` | 0 to 1, % | fades the element and everything in it |
| `color` | color | the text color |
| `font-weight` | normal, bold, number | bold from 600 |
| `font-size` | px | the text size |
| `font-style` | normal, italic | italic text |
| `font-family` | a family name | the first family listed |
| `font` | [italic] [weight] <size>px <family> | the style, weight, size and family in one |
| `letter-spacing` | normal, px | the space between letters |
| `line-height` | normal, number, %, px | the height of a line of text, on labels, links, buttons, check boxes and the text inputs |
| `text-transform` | none, uppercase, lowercase, capitalize | the case the text of a label, a link, a button, a check box or a radio is shown in; the value stays as written |
| `content` | strings, attr(name), open-quote, close-quote, none | the generated text of a `::before` or `::after` |
| `word-spacing` | normal, px | extra space between words, on the same components as `text-transform` |
| `text-indent` | px | the space before the text of a one-line component |
| `text-shadow` | none, <x> <y> [blur] [color], ... | shadows behind the text of a label, a link, a check box or a radio |
| `text-align` | start, center, end, left, right | where one line of text sits in a label, a link, a button, a check box or a one-line input |
| `white-space` | normal, pre-wrap, pre, nowrap | pre and nowrap stop a text area wrapping its lines |
| `text-decoration` | none, underline, line-through | a line under or through the text of a link, a label, a button, a check box or a text input |
| `transition` | <property> <time> [easing] [delay], ..., none | moves a change of a size, margin, padding, color, font size, opacity, transform, filter or background over the time, run by the host; a reveal opens and closes by its height |
| `animation` | <name> <time> [easing] [delay] [count] [direction] [fill] | runs the `@keyframes` rule of that name, run by the host |
| `animation-name` | a `@keyframes` name, none | the name of the animation |
| `animation-duration` | time | the duration of the animation |
| `animation-delay` | time | the delay of the animation |
| `animation-timing-function` | easing | the easing of the animation |
| `animation-iteration-count` | number, infinite | the count of the animation |
| `animation-direction` | normal, reverse, alternate, alternate-reverse | the direction of the animation |
| `animation-fill-mode` | none, forwards, backwards, both | the fill of the animation |
| `accent-color` | color | the fill of a progress bar, the mark of a check box, the selected row of a combo box |
| `caret-color` | color | the text cursor of a text input |
| `scrollbar-color` | auto, color | the thumb and the track of the scroll bars, as `<thumb> <track>` |
| `scrollbar-width` | auto, thin, none | thin makes the scroll bars narrow, none hides them |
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
