/** A quoted attribute value of a start tag, with the range of the text between its quotes. */
export interface AttributeValue {
  tag: string;
  attribute: string;
  value: string;
  start: number;
  end: number;
}

const START_TAG = /<(?<tag>[A-Za-z][\w.:-]*)(?<body>(?:"[^"]*"|'[^']*'|\{[^}]*\}|[^>"'{])*)>/gu;
const ATTRIBUTE = /(?<attribute>[\w:|.-]+)\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)')/gu;
// Script and style bodies hold no markup: blanked to spaces, so offsets keep their place
const CODE_BLOCKS = /(<(?:script|style)\b[^>]*>)([\s\S]*?)(<\/(?:script|style)>)/giu;

function markupOnly(text: string) {
  return text.replaceAll(
    CODE_BLOCKS,
    (_match, open: string, body: string, close: string) => open + " ".repeat(body.length) + close
  );
}

/**
 * Every quoted attribute value of the start tags of a markup file (a Svelte component, HTML, XML), outside its
 * `<script>` and `<style>` blocks; `{expression}` values are left out.
 *
 * @example
 *   attributeValues('<Image stretch="Fill" />'); // [{ tag: "Image", attribute: "stretch", value: "Fill", start: 16, end: 20 }]
 * @param text - The whole file.
 * @returns The values in document order.
 */
export function attributeValues(text: string) {
  return [...markupOnly(text).matchAll(START_TAG)].flatMap(tagMatch => {
    const { tag = "", body = "" } = tagMatch.groups ?? {};
    const bodyStart = tagMatch.index + 1 + tag.length;
    return [...body.matchAll(ATTRIBUTE)].map(match => {
      const { attribute = "", double, single } = match.groups ?? {};
      const value = double ?? single ?? "";
      // The closing quote ends the match, the value ends just before it
      const end = bodyStart + match.index + match[0].length - 1;
      return {
        tag,
        attribute,
        value,
        start: end - value.length,
        end
      } satisfies AttributeValue;
    });
  });
}
