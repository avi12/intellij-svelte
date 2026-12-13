// The one escape for text that goes into HTML or XML, as element text or inside a double-quoted attribute.

const ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;"
};
const ESCAPABLE = /[&<>"]/gu;

/**
 * Text safe in HTML or XML markup: in an element's text and in a double-quoted attribute value.
 *
 * @example
 * const url = 'https://example.com/?q="x"';
 * const link = `<a href="${escapeMarkup(url)}">${escapeMarkup("a < b")}</a>`;
 * // <a href="https://example.com/?q=&quot;x&quot;">a &lt; b</a>
 */
export function escapeMarkup(text: string) {
  return text.replaceAll(ESCAPABLE, character => ESCAPES[character] ?? character);
}
