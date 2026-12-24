import type { Claims } from "#scripts/css-support/claim.ts";
import { never, works } from "#scripts/css-support/claim.ts";

const SIZES = [
  "block-size",
  "height",
  "inline-size",
  "max-block-size",
  "max-height",
  "max-inline-size",
  "max-width",
  "min-block-size",
  "min-height",
  "min-inline-size",
  "min-width",
  "width"
] as const;

const MARGINS = [
  "margin",
  "margin-block",
  "margin-block-end",
  "margin-block-start",
  "margin-bottom",
  "margin-inline",
  "margin-inline-end",
  "margin-inline-start",
  "margin-left",
  "margin-right",
  "margin-top"
] as const;

/** `anchor-size()` in every property that sizes an element or gives it room. */
function anchoredSizes() {
  return Object.fromEntries(
    [...SIZES, ...MARGINS].map(property => [
      `css.properties.${property}.anchor-size`,
      works(`.tip { position: absolute; position-anchor: --a; ${property}: anchor-size(--a width, 4px) }`)
    ])
  );
}

const ALIGNED = {
  "align-content": "flex-wrap: wrap; align-content",
  "align-items": "align-items",
  "align-self": "align-self",
  "justify-content": "justify-content",
  "justify-items": "justify-items",
  "justify-self": "justify-self",
  "place-content": "flex-wrap: wrap; place-content",
  "place-items": "place-items",
  "place-self": "place-self"
} as const;

/** Every alignment in each kind of panel it works in, and its words that a key cannot spell. */
function alignments() {
  const entries = Object.entries(ALIGNED).flatMap(([property, written]) => {
    const key = `css.properties.${property}`;
    const isJustifying = property === "justify-content";
    return [
      [`${key}.context_flex`, works(`.a { display: flex; ${written}: center }`)],
      [`${key}.context_grid`, works(`.a { display: grid; ${written}: center }`)],
      [`${key}.safe`, works(`.a { display: flex; ${written}: safe center }`)],
      [`${key}.unsafe`, works(`.a { display: flex; ${written}: unsafe center }`)],
      ...(isJustifying
        ? []
        : ([
            [`${key}.first_baseline`, works(`.a { display: flex; ${written}: first baseline }`)],
            [`${key}.last_baseline`, works(`.a { display: flex; ${written}: last baseline }`)]
          ] as const))
    ] as const;
  });
  const listed: ReadonlySet<string> = new Set([
    "align-content.context_flex",
    "align-content.context_grid",
    "align-content.first_baseline",
    "align-content.last_baseline",
    "align-content.safe",
    "align-content.unsafe",
    "align-items.context_flex",
    "align-items.context_grid",
    "align-items.first_baseline",
    "align-items.last_baseline",
    "align-items.safe",
    "align-items.unsafe",
    "align-self.context_flex",
    "align-self.context_grid",
    "align-self.first_baseline",
    "align-self.last_baseline",
    "align-self.safe",
    "align-self.unsafe",
    "justify-content.context_flex",
    "justify-content.context_grid",
    "justify-content.safe",
    "justify-content.unsafe",
    "justify-items.context_flex",
    "justify-items.context_grid",
    "justify-self.context_grid",
    "place-content.context_flex",
    "place-content.context_grid",
    "place-items.context_flex",
    "place-items.context_grid",
    "place-self.context_flex",
    "place-self.context_grid"
  ]);
  return Object.fromEntries(entries.filter(([key]) => listed.has(key.replace("css.properties.", ""))));
}

const NO_RUBY = "Swing cannot set small text above the letters it belongs to: put a label over another in a column";

/** The parts of a ruby, none of which an IDE can draw. */
function rubies() {
  return Object.fromEntries(
    ["ruby", "ruby-base", "ruby-base-container", "ruby-text", "ruby-text-container"].map(display => [
      `css.properties.display.${display}`,
      never({
        reason: NO_RUBY,
        css: `panel { display: ${display} }`
      })
    ])
  );
}

const NO_SPILL = "Swing clips every element to its own bounds, so content past them is cut as with hidden";

/** `visible`, the one overflow an IDE cannot have. */
function spills() {
  return Object.fromEntries(
    ["overflow", "overflow-x", "overflow-y"].map(property => [
      `css.properties.${property}.visible`,
      never({
        reason: NO_SPILL,
        css: `panel { ${property}: visible }`
      })
    ])
  );
}

/** The features of `layout` whose key alone does not say how to try them. */
export const LAYOUT_CLAIMS: Claims = {
  ...anchoredSizes(),
  ...alignments(),
  ...rubies(),
  ...spills(),
  "css.properties.align-content.context_block": works("panel { height: 200px; align-content: center }"),
  "css.properties.align-content.context_multicol": works("panel { columns: 2; align-content: space-between }"),
  "css.properties.align-items.context_flex.end_in_flex": works("panel { display: flex; align-items: end }"),
  "css.properties.align-items.context_flex.start_in_flex": works("panel { display: flex; align-items: start }"),
  "css.properties.align-self.context_flex.stretch_in_flex": works("panel > button { align-self: stretch }"),
  "css.properties.align-self.context_position_absolute": works(".tip { position: absolute; top: 0; align-self: end }"),
  "css.properties.caption-side.writing-mode_relative_values": works("panel { caption-side: block-end }"),
  "css.properties.content-visibility.is_animatable": works(
    "panel { transition: content-visibility 1s allow-discrete } panel:hover { content-visibility: hidden }"
  ),
  "css.properties.display.is_animatable": works(
    "panel { transition: display 1s allow-discrete, opacity 1s } panel:hover { display: none; opacity: 0 }"
  ),
  "css.properties.contain-intrinsic-size.auto_none": works("panel { contain-intrinsic-size: auto none }"),
  "css.properties.display.contents.contents_unusual": works("svg-image { display: contents }"),
  "css.properties.display.list-item.legend-support": never({
    reason: "no component of an IDE is a legend: a group of fields takes its name from a label"
  }),
  "css.properties.display.math": never({
    reason: "Swing has no layout for formulas: draw the formula in a web view, or as a picture",
    css: "panel { display: math }"
  }),
  "css.properties.display.multi-keyword_values": works("panel { display: inline flex }"),
  "css.properties.display.none.option_is_hidden": never({
    reason: "the choices of a combo box are data, not elements: leave the choice out of its items"
  }),
  "css.properties.flex-grow.less_than_zero_animate": works("panel { flex-grow: 0.5; transition: flex-grow 0.2s }"),
  "css.properties.gap.flex_context": works("panel { display: flex; gap: 4px 8px }"),
  "css.properties.gap.grid_context": works("panel { display: grid; gap: 4px 8px }"),
  "css.properties.gap.grid_context.calc_values": works("panel { display: grid; gap: calc(4px + 1em) }"),
  "css.properties.gap.grid_context.percentage_values": works("panel { display: grid; gap: 5% }"),
  "css.properties.gap.multicol_context": works("panel { columns: 2; gap: 12px }"),
  "css.properties.justify-items.context_block": works("panel { justify-items: center }"),
  "css.properties.justify-self.context_block": works("panel > button { justify-self: center }"),
  "css.properties.justify-self.context_position_absolute": works(
    ".tip { position: absolute; left: 0; justify-self: end }"
  ),
  "css.properties.overflow.multiple_keywords": works("panel { overflow: hidden auto }"),
  "css.properties.place-self.context_position_absolute": works(
    ".tip { position: absolute; inset: 0; place-self: center }"
  ),
  "css.properties.row-gap.flex_context": works("panel { display: flex; flex-wrap: wrap; row-gap: 4px }"),
  "css.properties.row-gap.grid_context": works("panel { display: grid; row-gap: 4px }"),
  "css.properties.width.is_animatable": works(
    "panel { width: 20px; transition: width 0.2s } panel:hover { width: 50% }"
  ),
  "css.types.calc-size": works("panel { height: calc-size(auto, size * 0.5) }")
};
