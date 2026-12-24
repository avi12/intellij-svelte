import type { Claims } from "#scripts/css-support/claim.ts";
import { never, works } from "#scripts/css-support/claim.ts";

const INSETS = [
  "bottom",
  "inset",
  "inset-block",
  "inset-block-end",
  "inset-block-start",
  "inset-inline",
  "inset-inline-end",
  "inset-inline-start",
  "left",
  "right",
  "top"
] as const;

/** `anchor()` and `anchor-size()` in every property that places an element. */
function anchoredInsets() {
  const entries = INSETS.flatMap(property => {
    const key = `css.properties.${property}`;
    const tip = `.tip { position: fixed; position-anchor: --a; ${property}: `;
    return [
      [`${key}.anchor`, works(`${tip}anchor(center, 4px) }`)],
      [`${key}.anchor-size`, works(`${tip}anchor-size(width) }`)]
    ] as const;
  });
  return Object.fromEntries(entries);
}

/** The functions of a track list, and a list that moves. */
function trackLists() {
  const entries = ["grid-template-columns", "grid-template-rows"].flatMap(property => {
    const key = `css.properties.${property}`;
    const grid = `.grid { display: grid; ${property}: `;
    const moving = `.grid { ${property}: 0fr; transition: ${property} 0.2s } .grid:hover { ${property}: 1fr }`;
    const frames = `@keyframes open { from { ${property}: 0fr } to { ${property}: 1fr } }`;
    return [
      [`${key}.fit-content`, works(`${grid}fit-content(200px) 1fr }`)],
      [`${key}.minmax`, works(`${grid}minmax(100px, 1fr) auto }`)],
      [`${key}.repeat`, works(`${grid}repeat(auto-fill, minmax(min(100%, 12em), 1fr)) }`)],
      [`${key}.animation`, works(`${moving} ${frames}`)]
    ] as const;
  });
  return Object.fromEntries(entries);
}

/** `shape-outside` with each kind of outline. */
function floatShapes() {
  const shapes = {
    circle: "circle(50%)",
    gradient: "linear-gradient(to right, black, transparent)",
    image: "linear-gradient(to right, black, transparent)",
    inset: "inset(0 50% 0 0)",
    path: 'path("M 0 0 L 40 40 L 0 40 Z")',
    polygon: "polygon(0 0, 100% 100%, 0 100%)"
  };
  const entries = Object.entries(shapes).map(
    ([name, shape]) =>
      [`css.properties.shape-outside.${name}`, works(`.photo { float: left; shape-outside: ${shape} }`)] as const
  );
  return Object.fromEntries(entries);
}

/** The features of `placement` whose key alone does not say how to try them. */
export const PLACEMENT_CLAIMS: Claims = {
  ...anchoredInsets(),
  ...trackLists(),
  ...floatShapes(),
  "css.properties.shape-image-threshold.percentages": works(
    ".photo { float: left; shape-outside: linear-gradient(black, transparent); shape-image-threshold: 50% }"
  ),
  "css.at-rules.position-try": works(
    "@position-try --below { position-area: bottom } .tip { position-try-fallbacks: --below }"
  ),
  "css.properties.anchor-name.position_after_layout": works(
    ".tip { position: fixed; top: anchor(--later bottom) } .later { anchor-name: --later }"
  ),
  "css.properties.column-gap.flex_context": works(".row { display: flex; column-gap: 5% }"),
  "css.properties.column-gap.grid_context": works(".grid { display: grid; column-gap: 1em }"),
  "css.properties.column-gap.multicol_context": works(".text { columns: 2; column-gap: 2em }"),
  "css.properties.column-gap.multicol_context.calc_values": works(".text { columns: 2; column-gap: calc(1em + 1%) }"),
  "css.properties.column-gap.multicol_context.percentage_values": works(".text { columns: 2; column-gap: 5% }"),
  "css.properties.column-rule-color.multiple_colors": works(
    ".grid { column-rule: 1px solid; column-rule-color: red, blue }"
  ),
  "css.properties.column-rule-color.repeat": works(
    ".grid { column-rule: 1px solid; column-rule-color: gray, repeat(auto, red, blue), gray }"
  ),
  "css.properties.columns.column-height": works(".text { columns: 3 / 200px }"),
  "css.properties.position-area.disables_auto_margins_and_insets": works(
    ".tip { position: absolute; position-anchor: --a; position-area: bottom; margin: auto; top: auto }"
  ),
  "css.properties.position-try-fallbacks.position-area": works(
    ".tip { position: fixed; position-anchor: --a; position-try-fallbacks: top left, bottom span-right }"
  ),
  "css.properties.position.absolutely_positioned_flex_children": works(
    ".row { display: flex; justify-content: center } .badge { position: absolute }"
  ),
  "css.properties.position.position_sticky_table_elements": never({
    reason:
      "a table here is the IDE's own, not one built of rows and cells an author can style: its header stays in view by itself"
  }),
  "css.properties.z-index.negative_values": works(".behind { position: relative; z-index: -1 }"),
  "css.types.anchor": works(".tip { position: absolute; top: calc(anchor(--a bottom) + 4px) }"),
  "css.types.anchor-size": works(".tip { position: absolute; width: anchor-size(--a width) }"),
  "css.types.anchor-size.inset_margin": works(".tip { position: absolute; margin-left: anchor-size(width) }"),
  "css.types.anchor-size.is_animatable": works(".tip { width: anchor-size(width); transition: width 0.2s }"),
  "css.types.anchor.is_animatable": works(".tip { top: anchor(bottom); transition: top 0.2s }")
};
