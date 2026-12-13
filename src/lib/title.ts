// What a user reads for a name: an identifier, a file or folder name, a resource key, spelled out as words.

// Where a word ends inside one run of letters and digits: before an upper-case letter that follows a lower-case one
// (`fillColor`), before the last capital of an acronym that a word follows (`AAFill`), and between letters and digits
const WORD_BOUNDARY = /(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[A-Za-z])(?=\d)|(?<=\d)(?=[A-Za-z])/u;
const ACRONYM = /^[A-Z]{2,}$/u;

/**
 * The words of a name, in the case a sentence writes them: PascalCase, camelCase, kebab-case and snake_case are all
 * split, an acronym (two capitals or more) keeps its capitals, every other word is lower case, and a number is a
 * word of its own.
 *
 * @example
 *   nameWords("AccentAAFillColorDefaultBrush"); // ["accent", "AA", "fill", "color", "default", "brush"]
 *   nameWords("XMLHttpRequest"); // ["XML", "http", "request"]
 *   nameWords("system_accent-color2"); // ["system", "accent", "color", "2"]
 * @param name - The identifier.
 * @returns Its words, none for a name without letters or digits.
 */
export function nameWords(name: string) {
  return name
    .split(/[^A-Za-z0-9]+/u)
    .flatMap(run => run.split(WORD_BOUNDARY))
    .filter(word => word.length > 0)
    .map(word => (ACRONYM.test(word) ? word : word.toLowerCase()));
}

/**
 * A name as the words a reader says, for every text that echoes an identifier: a description, a label, a caption.
 *
 * @example
 *   nameToWords("AccentAAFillColorDefaultBrush"); // "accent AA fill color default brush"
 *   nameToWords("--control-corner-radius"); // "control corner radius"
 *   nameToWords("maxLength"); // "max length"
 * @param name - The identifier.
 * @returns The words, apart, in sentence case without the leading capital.
 */
export function nameToWords(name: string) {
  return nameWords(name).join(" ");
}

function capitalize(word: string) {
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

/** Every word capitalized: `todo-lines` is `["Todo", "Lines"]`. */
export function titleWords(name: string) {
  return nameWords(name).map(capitalize);
}

/** Every word capitalized, apart: `my-plugin` is `My Plugin`. */
export function titleOf(name: string) {
  return titleWords(name).join(" ");
}

/** Only the first letter capitalized: `todo-lines` and `todoLines` are `Todo lines`. */
export function sentenceOf(name: string) {
  return capitalize(nameToWords(name));
}
