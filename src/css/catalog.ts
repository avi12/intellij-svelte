import { cssRegistrySchema, declarationProblemSchema, runtimeAddon } from "#src/native-addon/index.js";
import { Tag } from "#src/protocol/names/tag.js";

// What the CSS engine understands, as data for an editor: the engine's registry is the only source, so a
// completion, a hover or an inspection written on top of this stays true as the engine changes.

const KEYWORD_PATTERN = /^[a-z][a-z-]*$/u;
const FUNCTION_PATTERN = /^[a-z-]+\(\)$/u;
// The word itself: `preserve-parent-color` is a keyword of its own
const COLOR_WORD = /(?<![\w-])colors?(?![\w-])/u;
/** What an `accepts` text calls a kind of value, which nobody writes as a word. */
const NOT_KEYWORDS: ReadonlySet<string> = new Set([
  "a family name",
  "angle",
  "color",
  "fr",
  "integer",
  "length",
  "names",
  "number",
  "numbers",
  "percentage",
  "px",
  "ratio",
  "string",
  "strings"
]);
const CUSTOM_VALUES = ["var()"];
const COLOR_VALUES = [
  "light-dark()",
  "color-mix()",
  "contrast-color()",
  "alpha()",
  "rgb()",
  "hsl()",
  "hwb()",
  "lab()",
  "lch()",
  "oklab()",
  "oklch()",
  "color()",
  "currentcolor",
  "transparent",
  "Canvas",
  "CanvasText",
  "AccentColor",
  "AccentColorText"
];
const UPPER_CASE = /[A-Z]/gu;

/**
 * The values a property takes, from the description of what it accepts: its keywords, its functions, the ways to write a
 * color where it takes one, and `var()` for every property.
 *
 * @example
 *   const values = acceptedValues("none | block | flex");
 * @param accepts - The `accepts` text of a property, as the README's table has it.
 * @returns The values an editor can offer, each once.
 */
export function acceptedValues(accepts: string) {
  const parts = accepts.split(",").map(part => part.trim());
  const functions = parts.filter(part => FUNCTION_PATTERN.test(part));
  const keywords = parts.filter(part => KEYWORD_PATTERN.test(part) && !NOT_KEYWORDS.has(part));
  const color = COLOR_WORD.test(accepts) ? COLOR_VALUES : [];
  return [...new Set([...keywords, ...functions, ...color, ...CUSTOM_VALUES])];
}

/**
 * The tags a stylesheet can use as selectors: one per component.
 *
 * @example
 *   const tags = cssTags();
 * @returns The tag names, such as `button` and `progress-bar`.
 */
export function cssTags() {
  const tags: readonly string[] = Object.values(Tag);
  return tags;
}

function registry() {
  return cssRegistrySchema.parse(JSON.parse(runtimeAddon().cssRegistry()));
}

/**
 * Every property the engine supports, with what it accepts and does, the values to offer, and the tags that read
 * it. `keys` are the style keys it writes: a part of a component reads only the properties that write a key it has.
 *
 * @returns One row per property; `tags` is `undefined` when every tag reads it.
 * @example
 *   const names = cssProperties().map(({ name }) => name);
 */
export function cssProperties() {
  return registry().properties.map(({ name, accepts, effect, tags, keys }) => ({
    name,
    accepts,
    effect,
    values: acceptedValues(accepts),
    tags,
    keys
  }));
}

/**
 * Every pseudo-class a selector may name, with what it means and the tags it is about.
 *
 * @returns One row per pseudo-class; `tags` is `undefined` when it is about every tag.
 * @example
 *   const names = cssPseudoClasses().map(({ name }) => name);
 */
export function cssPseudoClasses() {
  return registry().pseudoClasses.map(({ name, description, tags }) => ({
    name,
    description,
    tags
  }));
}

/**
 * Every pseudo-element a selector may name: the parts of a component, with what each reads and the tags it is on.
 *
 * @returns One row per pseudo-element, written without its colons.
 * @example
 *   const names = cssPseudoElements().map(({ name }) => name);
 */
export function cssPseudoElements() {
  return registry().pseudoElements.map(({ name, part, tags, keys }) => {
    const reads = keys.map(key => key.replaceAll(UPPER_CASE, letter => `-${letter.toLowerCase()}`));
    return {
      name,
      description: `The ${part} of the component; it reads ${reads.join(", ")}`,
      tags,
      keys
    };
  });
}

/**
 * The warning the build gives for a declaration the host does not understand, word for word: the file, the selector
 * and the property, then the reason.
 *
 * @param options - Where the declaration is, and what it says.
 * @returns The warning, or `null` when the host understands the declaration.
 * @example
 *   declarationWarning({ file: "a.css", selector: ".a", property: "position", value: "absolute" });
 */
export function declarationWarning(options: { file: string; selector: string; property: string; value: string }) {
  return declarationProblemSchema.parse(runtimeAddon().declarationWarning(options));
}

/**
 * Why the host does nothing with a declaration, without the file and the selector.
 *
 * @param options - The property and its value.
 * @returns The reason, or `null` when the host understands it.
 * @example
 * declarationProblem({ property: "position", value: "absolute" }); // "the property \"position\" does nothing here: ..."
 */
export function declarationProblem({ property, value }: { property: string; value: string }) {
  return declarationProblemSchema.parse(runtimeAddon().declarationProblem(property, value));
}
