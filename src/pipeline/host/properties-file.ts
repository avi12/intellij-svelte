// Java's `.properties` format, as `java.util.Properties.load(InputStream)`
// reads it: Latin-1 bytes, a backslash escapes, and anything else travels as
// `\uXXXX`. A value written unescaped loses its backslashes (JSON's among them).

const NAMED_ESCAPES: ReadonlyMap<string, string> = new Map([
  ["\\", "\\\\"],
  ["\n", "\\n"],
  ["\r", "\\r"],
  ["\t", "\\t"],
  ["\f", "\\f"]
]);
const NEEDS_ESCAPE = /[^ -~]|\\/gu;
const KEY_SEPARATORS = /[=: #!]/gu;
const LEADING_SPACE = /^ /u;
const HEX = 16;
const UNIT_DIGITS = 4;

function unicodeEscape(character: string) {
  return Array.from(
    { length: character.length },
    (_, index) => `\\u${character.charCodeAt(index).toString(HEX).padStart(UNIT_DIGITS, "0")}`
  ).join("");
}

function escapeValue(value: string) {
  return value
    .replaceAll(NEEDS_ESCAPE, character => NAMED_ESCAPES.get(character) ?? unicodeEscape(character))
    .replace(LEADING_SPACE, "\\ ");
}

function escapeKey(key: string) {
  return escapeValue(key).replaceAll(KEY_SEPARATORS, character => `\\${character}`);
}

/**
 * The text of a `.properties` file that `java.util.Properties` reads back to
 * exactly these keys and values, whatever characters they hold.
 *
 * @param properties - The keys and their values.
 * @returns One `key=value` line each, in ASCII.
 */
export function renderProperties(properties: Readonly<Record<string, string>>) {
  return Object.entries(properties)
    .map(([key, value]) => `${escapeKey(key)}=${escapeValue(value)}\n`)
    .join("");
}
