// XML with the offset of everything in it, read as far as it goes: an editor's text is usually half typed.

/** An attribute and where its name and value are. */
export interface XmlAttribute {
  readonly name: string;
  readonly value: string;
  readonly nameStart: number;
  readonly nameEnd: number;
  /** The range between the quotes. */
  readonly valueStart: number;
  readonly valueEnd: number;
}

/** An element and where it is: `start` is its `<`, `end` is past its closing tag. */
export interface XmlElement {
  readonly tagName: string;
  readonly attributes: readonly XmlAttribute[];
  readonly children: readonly XmlElement[];
  readonly parent: XmlElement | null;
  readonly textContent: string;
  readonly start: number;
  readonly end: number;
  /** Where the start tag ends, past its `>`. */
  readonly contentStart: number;
  getAttribute(name: string): string | null;
  /** Every element below this one with the name, in order; `*` is any name. */
  getElementsByTagName(name: string): XmlElement[];
}

/** What makes the text not well formed. */
export interface XmlError {
  readonly message: string;
  readonly start: number;
  readonly end: number;
}

interface OpenElement extends XmlElement {
  children: OpenElement[];
  textContent: string;
  end: number;
}

const TOKEN =
  /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[(?<cdata>[\s\S]*?)(?:\]\]>|$)|<[!?][^>]*>?|<\/(?<closing>[\w.:-]*)\s*>?|<(?<opening>[A-Za-z_][\w.:-]*)(?<attributes>(?:[^<>"'/]|"[^"]*"?|'[^']*'?|\/(?!>))*)(?<end>\/?>)?|(?<text>[^<]+|<)/gu;
const ATTRIBUTE = /(?<name>[^\s=/"']+)(?:\s*=\s*(?<quoted>"[^"]*"?|'[^']*'?))?/gu;
const ENTITY = /&(?:#x(?<hex>[\da-fA-F]+)|#(?<decimal>\d+)|(?<named>amp|lt|gt|quot|apos));/gu;
const NAMED_ENTITIES: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"]
]);
const HEXADECIMAL = 16;
const LAST_CODE_POINT = 0x10ffff;

function decode(text: string) {
  return text.replace(ENTITY, (entity, hex?: string, decimal?: string, named?: string) => {
    if (named !== undefined) {
      return NAMED_ENTITIES.get(named) ?? entity;
    }

    const code = hex === undefined ? Number(decimal) : Number.parseInt(hex, HEXADECIMAL);
    return code > LAST_CODE_POINT ? entity : String.fromCodePoint(code);
  });
}

function attributesOf({ source, offset }: { source: string; offset: number }) {
  return Array.from(source.matchAll(ATTRIBUTE), match => {
    const { name = "", quoted = "" } = match.groups ?? {};
    const nameStart = offset + match.index;
    const quote = quoted.charAt(0);
    const isClosed = quoted.length > 1 && quoted.endsWith(quote);
    const raw = quoted.slice(1, isClosed ? -1 : undefined);
    const valueStart = nameStart + match[0].length - quoted.length + (quoted === "" ? 0 : 1);
    return {
      name,
      value: decode(raw),
      nameStart,
      nameEnd: nameStart + name.length,
      valueStart,
      valueEnd: valueStart + raw.length
    };
  });
}

function createElement({
  tagName,
  attributes,
  parent,
  start,
  contentStart
}: Pick<XmlElement, "tagName" | "attributes" | "parent" | "start" | "contentStart">) {
  const element: OpenElement = {
    tagName,
    attributes,
    parent,
    start,
    contentStart,
    end: contentStart,
    children: [],
    textContent: "",
    getAttribute: name => attributes.find(attribute => attribute.name === name)?.value ?? null,
    getElementsByTagName: name =>
      element.children.flatMap(child => [
        ...(name === "*" || child.tagName === name ? [child] : []),
        ...child.getElementsByTagName(name)
      ])
  };
  return element;
}

/**
 * Reads XML text into elements that know where they are, and says what is not well formed.
 *
 * @example
 * const { documentElement, errors } = parseXml('<server port="80"/>');
 * documentElement?.getAttribute("port"); // "80"
 * @param text - The document, complete or not.
 * @returns The root element (null for a text with none) and the errors.
 */
export function parseXml(text: string) {
  const errors: XmlError[] = [];
  const open: OpenElement[] = [];
  let documentElement: XmlElement | null = null;

  function addText(content: string) {
    for (const element of open) {
      element.textContent += content;
    }
  }

  function close({ closing, start, end }: { closing: string; start: number; end: number }) {
    const depth = open.findLastIndex(element => element.tagName === closing);
    if (depth === -1) {
      errors.push({
        message: `</${closing}> closes no open element`,
        start,
        end
      });
      return;
    }

    for (const element of open.splice(depth)) {
      element.end = end;

      if (element.tagName !== closing) {
        errors.push({
          message: `<${element.tagName}> is not closed`,
          start: element.start,
          end: element.contentStart
        });
      }
    }
  }

  for (const match of text.matchAll(TOKEN)) {
    const { cdata, closing, opening, attributes = "", end: tagEnd, text: content } = match.groups ?? {};
    const start = match.index;
    const end = start + match[0].length;
    if (opening !== undefined) {
      const parent = open.at(-1) ?? null;
      const element = createElement({
        tagName: opening,
        attributes: attributesOf({
          source: attributes,
          offset: start + 1 + opening.length
        }),
        parent,
        start,
        contentStart: end
      });
      if (parent) {
        parent.children.push(element);
      } else if (documentElement) {
        errors.push({
          message: "a document has one root element",
          start,
          end
        });
      } else {
        documentElement = element;
      }

      if (tagEnd === undefined) {
        errors.push({
          message: `the tag <${opening}> is not finished`,
          start,
          end
        });
      }

      if (tagEnd !== "/>") {
        open.push(element);
      }
    } else if (closing !== undefined) {
      close({
        closing,
        start,
        end
      });
    } else if (content !== undefined) {
      addText(decode(content));
    } else if (cdata !== undefined) {
      addText(cdata);
    }
  }

  for (const element of open) {
    element.end = text.length;
    errors.push({
      message: `<${element.tagName}> is not closed`,
      start: element.start,
      end: element.contentStart
    });
  }

  const root: XmlElement | null = documentElement;
  return {
    documentElement: root,
    errors
  };
}
