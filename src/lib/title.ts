// What a user reads for a name nobody gave a title, made from a file or folder name.

function words(name: string) {
  return name.split(/[^A-Za-z0-9]+/u).filter(word => word.length > 0);
}

function capitalize(word: string) {
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
}

/** Every word capitalized: `todo-lines` is `["Todo", "Lines"]`. */
export function titleWords(name: string) {
  return words(name).map(capitalize);
}

/** Every word capitalized, apart: `my-plugin` is `My Plugin`. */
export function titleOf(name: string) {
  return titleWords(name).join(" ");
}

/** Only the first letter capitalized: `todo-lines` is `Todo lines`. */
export function sentenceOf(name: string) {
  return capitalize(words(name).join(" "));
}
