// Which area of the engine answers for a feature. The first pattern that matches wins, so each feature has one owner.

/** The areas, each with its claims in `claims/<area>.ts`. */
export const Area = {
  CASCADE: "cascade",
  VALUES: "values",
  LAYOUT: "layout",
  PLACEMENT: "placement",
  BOXES: "boxes",
  TEXT: "text",
  MOTION: "motion",
  INTERACTION: "interaction"
} as const;

/** One of {@link Area}. */
export type AreaName = (typeof Area)[keyof typeof Area];

const OWNERS: readonly (readonly [AreaName, RegExp])[] = [
  [Area.MOTION, /^css\.at-rules\.(?:keyframes|view-transition)/u],
  [Area.TEXT, /^css\.at-rules\.(?:font-|counter-style|page)/u],
  [Area.PLACEMENT, /^css\.at-rules\.position-try/u],
  [Area.CASCADE, /^css\.(?:at-rules|selectors)\./u],
  [Area.CASCADE, /^css\.types\.(?:attr|dashed-function|env|flex|global_keywords|if|sibling-|type|var)\b/u],
  [Area.PLACEMENT, /^css\.types\.anchor/u],
  [Area.MOTION, /^css\.types\.(?:easing-function|ray)\b/u],
  [Area.LAYOUT, /^css\.types\.calc-size\b/u],
  [Area.INTERACTION, /^css\.types\.dynamic-range/u],
  [Area.BOXES, /^css\.types\.(?:gradient|image|position|url)\b/u],
  [
    Area.BOXES,
    /^css\.types\.(?:basic-shape|blend-mode|corner-shape|filter-function|line-|shape|superellipse|transform-function)/u
  ],
  [Area.TEXT, /^css\.types\.(?:counters?|text-edge)\b/u],
  [Area.VALUES, /^css\.types\./u],
  [Area.CASCADE, /^css\.properties\.(?:all|custom-property|container)\b/u],
  [
    Area.MOTION,
    /^css\.properties\.(?:animation|interpolate-size|offset|timeline|transition|trigger-scope|view-|will-change)/u
  ],
  [Area.MOTION, /^css\.properties\.scroll-timeline/u],
  [
    Area.INTERACTION,
    /^css\.properties\.(?:accent-color|appearance|caret|color-scheme|cursor|dynamic-range|forced-color|ime-mode|interactivity|interest-|overscroll|pointer-events|print-color|color-adjust|resize|scroll|touch-action|user-select|window-drag|link-parameters|frame-sizing|speak)/u
  ],
  [
    Area.PLACEMENT,
    /^css\.properties\.(?:anchor|bottom|clear|column|fit-tolerance|float|grid|inset|left|overlay|position|right|row-rule|rule|shape-|top|z-index)/u
  ],
  [
    Area.BOXES,
    /^css\.properties\.(?:background|backdrop|backface|border-(?!collapse|spacing)|border$|border\.|box-decoration|box-shadow|clip|color-interpolation|corner|cx|cy|d\b|fill|filter|flood|image-|isolation|lighting|marker|mask|mix-blend|object-|opacity|outline|paint-order|perspective|rotate|r\b|rx|ry|scale|shape-rendering|stop-|stroke|transform|translate|vector-effect|x\b|y\b)/u
  ],
  [
    Area.TEXT,
    /^css\.properties\.(?:-webkit-text|alignment-baseline|baseline-|break-|color$|color\.|content$|content\.|counter|direction|dominant|font|glyph|hanging|hyphen|initial-letter|letter|line-|list-|math-|orphans|page|quotes|ruby|tab-size|text-|unicode-bidi|vertical-align|white-space|widows|word-|wrap-|writing-mode|overflow-wrap)/u
  ],
  [Area.LAYOUT, /^css\.properties\./u]
];

/**
 * The area that answers for a feature.
 *
 * @throws {Error} When no area does, naming the feature: a new kind of key needs a row above.
 * @example
 *   const area = areaOf("css.properties.gap");
 */
export function areaOf(key: string) {
  const owner = OWNERS.find(([, pattern]) => pattern.test(key));
  if (!owner) {
    throw new Error(`${key} belongs to no area: add a row to scripts/css-support/areas.ts`);
  }

  return owner[0];
}
