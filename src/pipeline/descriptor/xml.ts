const INDENT = "  ";
const ESCAPES: ReadonlyMap<string, string> = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"]
]);

function escapeXml(text: string) {
  return text.replaceAll(/[&<>"]/gu, character => ESCAPES.get(character) ?? character);
}

/**
 * The lines of one XML element, escaped. An attribute whose value is absent
 * is left out, so optional options need no branches.
 *
 * @param options - The tag, its attributes, and its body: text, the lines of its children, or nothing for an empty element.
 * @returns The lines, the children indented one level.
 */
export function element({
  name,
  attributes,
  body
}: {
  name: string;
  attributes: Readonly<Record<string, string | undefined>>;
  body?: readonly string[] | string;
}) {
  const pairs = Object.entries(attributes).flatMap(([key, value]) =>
    value === undefined ? [] : [` ${key}="${escapeXml(value)}"`]
  );
  const open = `<${name}${pairs.join("")}`;
  if (body === undefined) {
    return [`${open}/>`];
  }

  const isText = typeof body === "string";
  return isText
    ? [`${open}>${escapeXml(body)}</${name}>`]
    : [`${open}>`, ...body.map(line => `${INDENT}${line}`), `</${name}>`];
}
