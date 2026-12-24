// `import text from "./note.txt" with { type: "text" }`: what the import gives is a module of its own, named by the
// file with a query, so the same file can be imported as code too. The dev server answers it (`Query::Text` of
// `hot-core`), and Node's hooks and the bundle do where it does not.

/** What an import's `type` says when it wants the file's text. */
const TEXT_TYPE = "text";
/** What names the text of a file, which `hot-core` reads the same way. */
export const TEXT_QUERY = "?text";
const BYTE_ORDER_MARK = "\u{feff}";

/**
 * Whether an import asks for the text of what it names.
 *
 * @param attributes - The import's attributes.
 * @returns `true` for `with { type: "text" }`.
 * @example
 *   asksForText({ type: "text" }); // true
 */
export function asksForText(attributes: { readonly type?: string | undefined } | undefined) {
  return attributes?.type === TEXT_TYPE;
}

/**
 * The module whose default export is a text.
 *
 * @param text - The file's text, whose byte order mark is no part of it.
 * @returns ESM JavaScript.
 * @example
 *   textModule("hello"); // 'export default "hello";'
 */
export function textModule(text: string) {
  const isMarked = text.startsWith(BYTE_ORDER_MARK);
  return `export default ${JSON.stringify(isMarked ? text.slice(BYTE_ORDER_MARK.length) : text)};`;
}
