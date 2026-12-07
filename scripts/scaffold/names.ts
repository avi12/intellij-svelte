/** The spellings of one kebab-case name. */
export function spellings(kebab: string) {
  const words = kebab.split("-");
  const pascal = words.map(word => `${word.charAt(0).toUpperCase()}${word.slice(1)}`).join("");
  return {
    kebab,
    pascal,
    camel: `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}`,
    snake: words.join("_").toUpperCase(),
    joined: words.join("")
  };
}

/** What `spellings` returns. */
export type Spellings = ReturnType<typeof spellings>;
