// Type stripping for every place of this repository that runs in Node: `web-hot`'s compiler, the production build and
// the hooks of a config. Only Node builtins are imported here, as `web-hot` loads this file from a `data:` URL.
import { stripTypeScriptTypes } from "node:module";

/** What stands in for the declaration, which is no longer, so every place in the text stays what it was. */
const STAND_IN = "const";
/** The head of a loop that opens a resource: Node's own reader of TypeScript takes `for (using a = b;;)` for an error. */
const USING_IN_FOR = /(?<=\bfor\s*\(\s*)(?:await\s+)?using\b/gu;

/**
 * Whether Node's own type stripping refuses a source that is right.
 *
 * @param source - TypeScript.
 * @returns `true` for one with a `for (;;)` that may open a resource in its head.
 * @example
 *   isRefusedByNode("for (using file = open(); ; ) {}"); // true
 */
export function isRefusedByNode(source) {
  return source.search(USING_IN_FOR) !== -1;
}

/** The text with each piece written over what is at its place. */
function overwritten({ text, pieces }) {
  let from = 0;
  const parts = pieces.flatMap(({ at, text: piece }) => {
    const before = text.slice(from, at);
    from = at + piece.length;
    return [before, piece];
  });
  return parts.join("") + text.slice(from);
}

/**
 * A TypeScript module with its types blanked out, every line and column where it was.
 *
 * @param source - TypeScript whose syntax can be erased.
 * @returns JavaScript.
 * @throws {Error} When the source has what cannot be erased, such as an `enum`.
 * @example
 *   stripTypes("let count: number = $state(0);");
 */
export function stripTypes(source) {
  const pieces = [...source.matchAll(USING_IN_FOR)].map(({ 0: text, index }) => ({
    at: index,
    text
  }));
  const stripped = stripTypeScriptTypes(
    overwritten({
      text: source,
      pieces: pieces.map(({ at, text }) => ({
        at,
        text: STAND_IN.padEnd(text.length)
      }))
    })
  );
  return overwritten({
    text: stripped,
    pieces
  });
}
