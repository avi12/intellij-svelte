import { cssValueSite, isInStyle } from "#src/css/previews/context.js";
import { functionsOf } from "#src/css/previews/values/args.js";
import { valuePicture } from "#src/css/previews/values/picture.js";

export { valuePicture } from "#src/css/previews/values/picture.js";

const DECLARATION = /(?<property>[a-z-]+)\s*:\s*(?<value>[^;{}"'\n]+)/giu;
const EMBED_WIDTH = 64;
const INLAY_SIZE = 16;

function declarationsIn({ text, path }: { text: string; path: string }) {
  return [...text.matchAll(DECLARATION)].flatMap(match => {
    const { property = "", value = "" } = match.groups ?? {};
    const valueStart = match.index + match[0].length - value.length;
    const isStyle = isInStyle({
      before: text.slice(0, valueStart),
      path
    });
    return isStyle
      ? [
          {
            property,
            value,
            valueStart
          }
        ]
      : [];
  });
}

/**
 * The picture of the value under the pointer, for a hover: the declaration's gradient, shadow, transform, filter,
 * clip path or easing drawn as an image, over the range of the function it is on (the whole value when the pointer
 * is on the property or between functions).
 *
 * @example
 *   export const hover = defineHover({
 *     filePatterns: ["*.svelte", "*.css"],
 *     run: ({ text, path, offset }) => cssValueHover({ text, path, offset })
 *   });
 * @param options - The whole file `text`, its `path` and the caret `offset`.
 * @returns The range and the HTML of an image, or null where no picture is drawn.
 */
export function cssValueHover({ text, path, offset }: { text: string; path: string; offset: number }) {
  const declaration = declarationsIn({
    text,
    path
  }).find(
    ({ property, valueStart, value }) =>
      offset >= valueStart - property.length - 1 && offset <= valueStart + value.length
  );
  if (declaration === undefined) {
    return null;
  }

  const svg = valuePicture(declaration);
  if (svg === undefined) {
    return null;
  }

  const inside = offset - declaration.valueStart;
  const call = functionsOf(declaration.value).find(({ start, end }) => inside >= start && inside <= end);
  const start = declaration.valueStart + (call?.start ?? 0);
  const end = declaration.valueStart + (call?.end ?? declaration.value.length);
  return {
    start,
    end,
    html: `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" width="${EMBED_WIDTH}">`
  };
}

/**
 * A small picture before each value of style that has one: gradients, shadows, transforms, filters, clip paths and
 * easings in a stylesheet, a `<style>` block or a `style=`.
 *
 * @example
 *   export const inlays = defineInlays({
 *     filePatterns: ["*.svelte", "*.css"],
 *     run: ({ text, path }) => cssValueInlays({ text, path })
 *   });
 * @param options - The whole file `text` and its `path`.
 * @returns Inlays for `defineInlays`.
 */
export function cssValueInlays({ text, path }: { text: string; path: string }) {
  return declarationsIn({
    text,
    path
  }).flatMap(declaration => {
    const svg = valuePicture(declaration);
    return svg === undefined
      ? []
      : [
          {
            offset: declaration.valueStart,
            image: {
              svg
            },
            width: INLAY_SIZE * 2,
            height: INLAY_SIZE,
            tooltip: declaration.property
          }
        ];
  });
}

const TEMPLATES: readonly (readonly [string, readonly (readonly [string, string])[]])[] = [
  [
    "background-image",
    [
      ["linear-gradient(90deg, #4a90d9, #f5c542)", "linear-gradient"],
      ["radial-gradient(circle, #4a90d9, #1b3a5c)", "radial-gradient"],
      ["conic-gradient(#4a90d9, #f5c542, #4a90d9)", "conic-gradient"]
    ]
  ],
  [
    "box-shadow",
    [
      ["0 4px 8px rgba(0, 0, 0, 0.4)", "0 4px 8px"],
      ["inset 0 2px 6px rgba(0, 0, 0, 0.5)", "inset 0 2px 6px"]
    ]
  ],
  [
    "transform",
    [
      ["rotate(15deg)", "rotate()"],
      ["scale(1.2)", "scale()"],
      ["skew(10deg, 5deg)", "skew()"]
    ]
  ],
  [
    "filter",
    [
      ["blur(2px)", "blur()"],
      ["grayscale(100%)", "grayscale()"],
      ["sepia(80%)", "sepia()"],
      ["hue-rotate(90deg)", "hue-rotate()"]
    ]
  ],
  [
    "clip-path",
    [
      ["circle(40% at 50% 50%)", "circle()"],
      ["polygon(50% 0%, 100% 100%, 0% 100%)", "polygon()"],
      ["inset(10% round 4px)", "inset()"]
    ]
  ],
  [
    "transition-timing-function",
    [
      ["cubic-bezier(0.4, 0, 0.2, 1)", "cubic-bezier()"],
      ["steps(4, end)", "steps()"]
    ]
  ]
];
const ALIASES = new Map([
  ["background", "background-image"],
  ["mask-image", "background-image"],
  ["text-shadow", "box-shadow"],
  ["backdrop-filter", "filter"],
  ["animation-timing-function", "transition-timing-function"]
]);

/**
 * Rows that insert a function value, each with its picture, for the property the caret is in: gradients for the
 * background and mask properties, shadows, `transform`, `filter` and `backdrop-filter`, `clip-path`, and the
 * `cubic-bezier()` and `steps()` of the timing properties. They are rows of their own (not `enrich`), since the IDE
 * offers no row for a function with its arguments.
 *
 * @example
 *   export const completion = defineCompletion({
 *     filePatterns: ["*.svelte", "*.css"],
 *     run: ({ text, path, offset }) => cssValueFunctionRows({ text, path, offset })
 *   });
 * @param options - The whole file `text`, its `path` and the caret `offset`.
 * @returns The rows and the pictures they share, or no rows where the caret is not in such a value.
 */
export function cssValueFunctionRows({ text, path, offset }: { text: string; path: string; offset: number }) {
  const site = cssValueSite({
    text,
    path,
    offset
  });
  const key = site === undefined ? undefined : (ALIASES.get(site.property) ?? site.property);
  const templates = TEMPLATES.find(([property]) => property === key)?.[1];
  if (site === undefined || templates === undefined) {
    return [];
  }

  const items = templates.map(([insertText, label]) => ({
    label,
    insertText,
    image: {
      svg:
        valuePicture({
          property: site.property,
          value: insertText
        }) ?? ""
    },
    replaceStart: site.replaceStart,
    replaceEnd: site.replaceEnd
  }));
  return items.filter(item => item.image.svg !== "");
}
