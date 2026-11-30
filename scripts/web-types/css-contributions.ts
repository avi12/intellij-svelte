import { acceptedValues } from "#src/css/catalog.js";
import { parseSelector } from "#src/css/selectors/selector.js";
import { describeProperties } from "#src/css/values/properties.js";

// What the CSS engine understands, read from its own public surface so this stays true as the registry changes:
// the properties (and what they accept and do) from `describeProperties`, the pseudo-classes from the message the
// selector parser gives for one it does not know. Anything the engine does not list is not offered.

const NAME_PATTERN = /`([^`]+)`/gu;
const SUPPORTED_PATTERN = /supported: (?<list>.*)$/u;
const PSEUDO_PATTERN = /:([a-z-]+)(?![\w(-])/gu;
const CUSTOM_DATA_VERSION = 1.1;
const PROBE = ":unsupported-probe";

/** Every property the engine supports, with the values it accepts and what it does. */
export function cssProperties() {
  const rows = describeProperties()
    .split("\n")
    .filter(line => line.startsWith("| `"));
  return rows.flatMap(row => {
    const [names = "", accepts = "", effect = ""] = row
      .slice(1, -1)
      .split(" | ")
      .map(cell => cell.trim());
    return [...names.matchAll(NAME_PATTERN)].map(match => ({
      name: match[1] ?? "",
      description: effect,
      values: acceptedValues(accepts)
    }));
  });
}

/** Every pseudo-class the selector parser admits. */
export function cssPseudoClasses() {
  const message = parseSelector(PROBE).error ?? "";
  const list = SUPPORTED_PATTERN.exec(message)?.groups?.["list"] ?? "";
  return [...list.matchAll(PSEUDO_PATTERN)].map(match => ({
    name: match[1] ?? "",
    description: `The :${match[1]} selector, as the engine's selector parser admits it.`
  }));
}

/** The `contributions.css` section of web-types. */
export function cssWebTypes() {
  return {
    properties: cssProperties().map(({ name, description, values }) => ({
      name,
      description,
      values
    })),
    "pseudo-classes": cssPseudoClasses()
  };
}

/** The same data in the format of `css.customData` of VS Code's CSS language service. */
export function cssCustomData() {
  return {
    version: CUSTOM_DATA_VERSION,
    properties: cssProperties().map(({ name, description, values }) => ({
      name,
      description,
      values: values.map(value => ({ name: value }))
    })),
    pseudoClasses: cssPseudoClasses().map(({ name, description }) => ({
      name: `:${name}`,
      description
    }))
  };
}
