// Reading a written descriptor back: the elements inside a stretch of it, with their offsets, so a part can be cut out
// exactly as it was written.

// `element` escapes every `<` of text and attribute values, so each raw `<` opens a tag.
const TAG = /<(?<closing>\/?)(?<name>[A-Za-z_][\w.:-]*)(?<attributes>(?:[^>"]|"[^"]*")*?)(?<selfClosing>\/?)>/gu;
const ATTRIBUTE = /(?<key>[\w.:-]+)="(?<value>[^"]*)"/gu;

/** One element of a descriptor's text. */
export interface Span {
  readonly name: string;
  readonly attributes: ReadonlyMap<string, string>;
  /** Offsets of the whole element, and of its body between the open and close tags. */
  readonly start: number;
  readonly end: number;
  readonly bodyStart: number;
  readonly bodyEnd: number;
}

/** The attributes written in an opening tag, by name. */
export function attributesOf(text: string) {
  return new Map([...text.matchAll(ATTRIBUTE)].map(({ groups }) => [groups?.["key"] ?? "", groups?.["value"] ?? ""]));
}

/** The elements directly inside `text` between `from` and `to`. */
export function childrenOf({ text, from, to }: { text: string; from: number; to: number }) {
  const children: Span[] = [];
  let depth = 0;
  let open:
    | {
        name: string;
        attributes: string;
        start: number;
        bodyStart: number;
      }
    | undefined;
  for (const match of text.slice(from, to).matchAll(TAG)) {
    const { closing = "", name = "", attributes = "", selfClosing = "" } = match.groups ?? {};
    const start = from + match.index;
    const end = start + match[0].length;
    const isTopLevel = depth === 0;
    if (selfClosing !== "" && isTopLevel) {
      children.push({
        name,
        attributes: attributesOf(attributes),
        start,
        end,
        bodyStart: end,
        bodyEnd: end
      });
      continue;
    }

    if (selfClosing !== "") {
      continue;
    }

    if (closing === "") {
      if (isTopLevel) {
        open = {
          name,
          attributes,
          start,
          bodyStart: end
        };
      }

      depth += 1;
      continue;
    }

    depth -= 1;

    if (depth === 0 && open !== undefined) {
      children.push({
        ...open,
        attributes: attributesOf(open.attributes),
        end,
        bodyEnd: start
      });
    }
  }

  return children;
}

/** The span widened to the whole lines it sits on, so cutting it leaves no blank line behind. */
export function linesOf({ text, span }: { text: string; span: Span }) {
  const lineStart = text.lastIndexOf("\n", span.start - 1) + 1;
  const newline = text.indexOf("\n", span.end);
  return text.slice(lineStart, newline === -1 ? text.length : newline + 1);
}
