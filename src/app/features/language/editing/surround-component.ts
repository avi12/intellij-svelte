const INDENT_STEP = "  ";

/**
 * Wraps a selection in a component's tag: `<Name attributes>selection</Name>`. A selection of several lines gets
 * the tags on lines of their own, and its lines move one step in, from the indentation of the line it starts on.
 * Whitespace around the selection stays outside the tags.
 *
 * @example
 * wrapInComponent({ text: "hi", start: 0, end: 2, name: "Button", attributes: 'variant="accent"' });
 * // { text: '<Button variant="accent">hi</Button>' }
 * @param options - The document text, the selection `start` to `end`, the component `name` and its `attributes`.
 * @returns The text that takes the selection's place, or null for a selection of nothing but whitespace.
 */
export function wrapInComponent({
  text,
  start,
  end,
  name,
  attributes
}: {
  text: string;
  start: number;
  end: number;
  name: string;
  attributes?: string | undefined;
}) {
  const selection = text.slice(start, end);
  const core = selection.trim();
  if (core === "") {
    return null;
  }

  const lead = selection.slice(0, selection.indexOf(core));
  const trail = selection.slice(lead.length + core.length);
  const open = `<${name}${attributes === undefined || attributes === "" ? "" : ` ${attributes}`}>`;
  const close = `</${name}>`;
  if (!core.includes("\n")) {
    return { text: `${lead}${open}${core}${close}${trail}` };
  }

  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const indent = /^[ \t]*/u.exec(text.slice(lineStart, start))?.[0] ?? "";
  const inner = core
    .split("\n")
    .map((line, index) => {
      if (line.trim() === "") {
        return "";
      }

      return index === 0 ? `${indent}${INDENT_STEP}${line}` : `${INDENT_STEP}${line}`;
    })
    .join("\n");
  return { text: `${lead}${open}\n${inner}\n${indent}${close}${trail}` };
}
