import path from "node:path";

import { cssProperties, cssPseudoClasses, cssPseudoElements, cssTags } from "intellij-svelte/css";

// The words the three providers say about the engine's CSS, all read from `intellij-svelte/css`.

const rows = cssProperties();
const properties = new Map(rows.map(property => [property.name, property]));

/**
 * Every supported property.
 *
 * @returns The rows of the catalog.
 */
export function cssPropertyRows() {
  return rows;
}

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function tagList(tags: readonly string[] | undefined) {
  return tags === undefined ? "every component" : tags.map(tag => `<code>${tag}</code>`).join(", ");
}

/**
 * The supported property of that name.
 *
 * @param name - A lower-case CSS property name.
 * @returns The property's row of the catalog, or `undefined` when the engine does not support it.
 */
export function propertyNamed(name: string) {
  return properties.get(name);
}

/**
 * Whether a tag reads a property.
 *
 * @param options - The property's row and the tags of the rule; no tags means any tag may be written.
 * @returns `true` when the property is worth offering for the rule.
 */
export function isReadBy({
  property,
  tags
}: {
  property: { tags: readonly string[] | undefined };
  tags: readonly string[];
}) {
  return property.tags === undefined || tags.length === 0 || tags.some(tag => property.tags?.includes(tag));
}

/**
 * The documentation popup of a property.
 *
 * @param name - A supported property's name.
 * @returns HTML, or `null` when the property is not supported.
 */
export function propertyDocs(name: string) {
  const property = properties.get(name);
  if (!property) {
    return null;
  }

  return `<p><b>${property.name}</b></p><p>${escapeHtml(property.effect)}</p><p>Accepts: ${escapeHtml(property.accepts)}</p><p>Read by: ${tagList(property.tags)}</p>`;
}

/**
 * The documentation popup of a component's tag selector.
 *
 * @param tag - A tag name.
 * @returns HTML, or `null` when it is not a component's tag.
 */
export function tagDocs(tag: string) {
  if (!cssTags().includes(tag)) {
    return null;
  }

  const read = rows.filter(property => property.tags === undefined || property.tags.includes(tag));
  const parts = cssPseudoElements().filter(element => element.tags.includes(tag));
  const states = cssPseudoClasses().filter(state => state.tags === undefined || state.tags.includes(tag));
  const partsLine =
    parts.length === 0 ? "" : `<p>Parts: ${parts.map(({ name }) => `<code>::${name}</code>`).join(", ")}</p>`;
  const statesLine = `<p>States: ${states.map(({ name }) => `<code>:${name}</code>`).join(", ")}</p>`;
  return `<p><b>&lt;${tag}&gt;</b>, a component's tag selector</p><p>Reads ${read.length} properties.</p>${partsLine}${statesLine}`;
}

/**
 * The documentation popup of a pseudo-class or pseudo-element.
 *
 * @param options - The name without its colons, and whether it had two.
 * @returns HTML, or `null` when the engine has no such selector.
 */
export function pseudoDocs({ name, isElement }: { name: string; isElement: boolean }) {
  const found = isElement
    ? cssPseudoElements().find(element => element.name === name)
    : cssPseudoClasses().find(state => state.name === name);
  if (!found) {
    return null;
  }

  const colons = isElement ? "::" : ":";
  return `<p><b>${colons}${name}</b></p><p>${escapeHtml(found.description)}</p><p>On: ${tagList(found.tags)}</p>`;
}

/**
 * The file name the build warnings use: the path from the project folder, with forward slashes.
 *
 * @param options - The file's absolute path and the project's folder, when the IDE says it.
 * @returns The name that matches the build's warning for the same file.
 */
export function warningFileName({ file, base }: { file: string; base: string | undefined }) {
  if (base === undefined) {
    return file;
  }

  const relative = path.relative(base, file);
  const isInside = relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
  return isInside ? relative.replaceAll("\\", "/") : file;
}
