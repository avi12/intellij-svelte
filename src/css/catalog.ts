import { Tag } from "#src/protocol/names/tag.js";

import { PART_KEYS, PART_TAGS, PSEUDO_ELEMENTS } from "./selectors/parts.ts";
import { PSEUDO_CLASS_TAGS, SIMPLE_PSEUDOS } from "./selectors/selector.ts";
import type { SimplePseudo } from "./selectors/selector.ts";
import { explainDeclaration, listProperties } from "./values/properties.ts";

// What the CSS engine understands, as data for an editor: the registry in this folder is the only source, so a
// completion, a hover or an inspection written on top of this stays true as the registry changes.

const KEYWORD_PATTERN = /^[a-z][a-z-]*$/u;
const FUNCTION_PATTERN = /^[a-z-]+\(\)$/u;
const NOT_KEYWORDS: ReadonlySet<string> = new Set(["px", "number", "color", "fr", "a family name"]);
const CUSTOM_VALUES = ["var()"];
const COLOR_VALUES = ["light-dark()"];
const UPPER_CASE = /[A-Z]/gu;

const PSEUDO_CLASS_DESCRIPTIONS: Readonly<Record<SimplePseudo, string>> = {
  root: "The root of the tool window or page",
  disabled: "A component that is not enabled",
  enabled: "A component that is enabled",
  hover: "The pointer is over the component (the IDE reports it only when a rule asks)",
  active: "The component is being pressed (the IDE reports it only when a rule asks)",
  focus: "The component has the keyboard focus (the IDE reports it only when a rule asks)",
  checked: "A checked box, or the selected tab",
  indeterminate: "A progress bar that shows motion alone, for work of unknown length"
};

/**
 * The values a property takes, from the description of what it accepts: its keywords, its functions, `light-dark()`
 * for a color, and `var()` for every property.
 *
 * @param accepts - The `accepts` text of a property, as the README's table has it.
 * @returns The values an editor can offer, each once.
 */
export function acceptedValues(accepts: string) {
  const parts = accepts.split(",").map(part => part.trim());
  const functions = parts.filter(part => FUNCTION_PATTERN.test(part));
  const keywords = parts.filter(part => KEYWORD_PATTERN.test(part) && !NOT_KEYWORDS.has(part));
  const color = accepts.includes("color") ? COLOR_VALUES : [];
  return [...new Set([...keywords, ...functions, ...color, ...CUSTOM_VALUES])];
}

/**
 * The tags a stylesheet can use as selectors: one per component.
 *
 * @returns The tag names, such as `button` and `progress-bar`.
 */
export function cssTags() {
  const tags: readonly string[] = Object.values(Tag);
  return tags;
}

/**
 * Every property the engine supports, with what it accepts and does, the values to offer, and the tags that read
 * it. `keys` are the style keys it writes: a part of a component reads only the properties that write a key it has.
 *
 * @returns One row per property; `tags` is `undefined` when every tag reads it.
 */
export function cssProperties() {
  return listProperties().map(({ name, accepts, effect, appliesTo, keys }) => ({
    name,
    accepts,
    effect,
    values: acceptedValues(accepts),
    tags: appliesTo,
    keys
  }));
}

/**
 * Every pseudo-class a selector may name, with what it means and the tags it is about.
 *
 * @returns One row per pseudo-class; `tags` is `undefined` when it is about every tag.
 */
export function cssPseudoClasses() {
  return SIMPLE_PSEUDOS.map(name => ({
    name,
    description: PSEUDO_CLASS_DESCRIPTIONS[name],
    tags: PSEUDO_CLASS_TAGS[name]
  }));
}

/**
 * Every pseudo-element a selector may name: the parts of a component, with what each reads and the tags it is on.
 *
 * @returns One row per pseudo-element, written without its colons.
 */
export function cssPseudoElements() {
  return Object.entries(PSEUDO_ELEMENTS).map(([name, part]) => {
    const reads = PART_KEYS[part].map(key => key.replaceAll(UPPER_CASE, letter => `-${letter.toLowerCase()}`));
    return {
      name,
      description: `The ${part} of the component; it reads ${reads.join(", ")}`,
      tags: PART_TAGS[part],
      keys: PART_KEYS[part]
    };
  });
}

/**
 * The warning the build gives for a declaration the host does not understand, word for word: the file, the selector
 * and the property, then the reason.
 *
 * @param options - Where the declaration is, and what it says.
 * @returns The warning, or `null` when the host understands the declaration.
 */
export function declarationWarning({
  file,
  selector,
  property,
  value
}: {
  file: string;
  selector: string;
  property: string;
  value: string;
}) {
  const reason = explainDeclaration({
    property,
    value
  });
  return reason === null ? null : `${file}: ${selector} { ${property}: ${value} } ${reason}`;
}

/**
 * Why the host does nothing with a declaration, without the file and the selector.
 *
 * @example
 * declarationProblem({ property: "position", value: "absolute" }); // "the property \"position\" does nothing here: ..."
 * @param options - The property and its value.
 * @returns The reason, or `null` when the host understands it.
 */
export { explainDeclaration as declarationProblem } from "./values/properties.ts";
