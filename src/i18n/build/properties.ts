import type { CatalogEntry } from "#src/i18n/catalog.js";
import { SUBSTITUTION_LIMIT } from "#src/i18n/catalog.js";
import { formatMessage } from "#src/i18n/format.js";

const ASCII_FIRST = 0x20;
const ASCII_LAST = 0x7e;
const HEX_WIDTH = 4;
const HEX_RADIX = 16;
const SLOT_TEXT = /\{\d\}/u;

/**
 * Where a locale's `.properties` goes: `messages.PluginBundle` is `messages/PluginBundle.properties`, and a locale adds
 * `_he`.
 *
 * @param options - The bundle name, the locale folder name and whether it is the default locale.
 * @returns The path relative to the resources folder.
 */
export function bundleFile({ bundle, locale, isDefault }: { bundle: string; locale: string; isDefault: boolean }) {
  const parts = bundle.split(".");
  const name = parts.pop() ?? bundle;
  return `${[...parts, isDefault ? name : `${name}_${locale}`].join("/")}.properties`;
}

function escapeValue(value: string) {
  return Array.from(value)
    .map(char => {
      const code = char.codePointAt(0) ?? 0;
      if (char === "\\") {
        return "\\\\";
      }

      if (char === "\n") {
        return "\\n";
      }

      const isPlainAscii = code >= ASCII_FIRST && code <= ASCII_LAST;
      if (isPlainAscii) {
        return char;
      }

      return `\\u${code.toString(HEX_RADIX).padStart(HEX_WIDTH, "0")}`;
    })
    .join("");
}

/**
 * One entry as the IDE's bundle reads it: `$1` becomes `{0}`, a placeholder is resolved, and an apostrophe is doubled when
 * the message has slots, because `MessageFormat` reads a single one as a quote.
 *
 * @param entry - A catalog entry.
 * @returns The value of the `.properties` line.
 */
export function bundleValue(entry: CatalogEntry) {
  const text = formatMessage({
    entry,
    substitutions: Array.from({ length: SUBSTITUTION_LIMIT }, (_item, index) => `{${index}}`)
  });
  return SLOT_TEXT.test(text) ? text.replaceAll("'", "''") : text;
}

/**
 * The text of one locale's `.properties` file.
 *
 * @param lines - Key to value, the values already through `bundleValue`.
 * @returns The file's text with the keys sorted and non-ASCII written as `\uXXXX`.
 */
export function renderProperties(lines: Readonly<Record<string, string>>) {
  return `${Object.entries(lines)
    .toSorted(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${escapeValue(value)}`)
    .join("\n")}\n`;
}
