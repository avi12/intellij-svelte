// Reads the CSS of a file just far enough for an editor: where the stylesheets are (a `.css` file is one, a
// `.svelte` file has one per `<style>`), which rule a place is in, and every declaration with its range. It does
// not judge anything; what the engine supports comes from `intellij-svelte/css`.

const STYLE_BLOCK = /<style\b[^>]*>(?<css>[\s\S]*?)<\/style>/giu;
const CSS_FILE = /\.css$/iu;

/** Where a place is relative to the braces around it. */
interface Frame {
  /** The text before the `{`, which is the selector of a rule or the prelude of an `@` rule. */
  readonly prelude: string;
  /** Whether it holds declarations: a rule, not an `@media` or `@layer`, which hold rules. */
  readonly isRule: boolean;
}

/** One `property: value` and where it sits. */
export interface ScannedDeclaration {
  readonly property: string;
  readonly value: string;
  /** The selector of the rule that holds it, as written. */
  readonly selector: string;
  readonly start: number;
  /** The end of the value, before any `;`. */
  readonly end: number;
  /** The end including the `;` that closes it. */
  readonly closeEnd: number;
}

/** What the scan knows once it reaches the end of the stylesheet or the place it was asked about. */
export interface Scan {
  /** The braces open at the stop, outermost first. */
  readonly frames: readonly Frame[];
  /** Where the statement the stop is in began. */
  readonly statementStart: number;
  readonly declarations: readonly ScannedDeclaration[];
}

/**
 * The stylesheets of a file.
 *
 * @param options - The file's path and text.
 * @returns The range of each stylesheet's text.
 */
export function stylesheetRanges({ path, text }: { path: string; text: string }) {
  if (CSS_FILE.test(path)) {
    return [
      {
        start: 0,
        end: text.length
      }
    ];
  }

  return [...text.matchAll(STYLE_BLOCK)].flatMap(match => {
    const css = match.groups?.["css"];
    if (css === undefined) {
      return [];
    }

    const start = match.index + match[0].indexOf(">") + 1;
    return [
      {
        start,
        end: start + css.length
      }
    ];
  });
}

function skipComment({ text, at }: { text: string; at: number }) {
  const close = text.indexOf("*/", at + 2);
  return close === -1 ? text.length : close + 2;
}

function skipString({ text, at }: { text: string; at: number }) {
  const quote = text[at];
  let index = at + 1;
  while (index < text.length && text[index] !== quote && text[index] !== "\n") {
    index += text[index] === "\\" ? 2 : 1;
  }

  return index + 1;
}

function closeStatement({
  text,
  frames,
  declarations,
  statementStart,
  end,
  closeEnd
}: {
  text: string;
  frames: readonly Frame[];
  declarations: ScannedDeclaration[];
  statementStart: number;
  end: number;
  closeEnd: number;
}) {
  const frame = frames.at(-1);
  if (frame?.isRule) {
    declarations.push(
      ...declarationOf({
        text,
        start: statementStart + text.slice(statementStart, end).search(/\S|$/u),
        end,
        closeEnd,
        selector: frame.prelude
      })
    );
  }
}

function declarationOf({
  text,
  start,
  end,
  closeEnd,
  selector
}: {
  text: string;
  start: number;
  end: number;
  closeEnd: number;
  selector: string;
}) {
  const statement = text.slice(start, end);
  const colon = statement.indexOf(":");
  const property = statement.slice(0, colon).trim();
  const value = statement
    .slice(colon + 1)
    .replace(/\s*!\s*important\s*$/iu, "")
    .trim();
  const isDeclaration = colon > 0 && property !== "" && value !== "" && /^-{0,2}[a-z][\w-]*$/iu.test(property);
  if (!isDeclaration) {
    return [];
  }

  return [
    {
      property: property.startsWith("--") ? property : property.toLowerCase(),
      value,
      selector,
      start,
      end: start + statement.trimEnd().length,
      closeEnd
    }
  ];
}

/**
 * Scans a stylesheet from its start, to its end or to `stopAt`.
 *
 * @param options - The text, the stylesheet's range in it, and optionally where to stop.
 * @returns The open braces, the start of the statement at the stop, and the declarations completed before it.
 */
export function scanStylesheet({
  text,
  range,
  stopAt = range.end
}: {
  text: string;
  range: {
    start: number;
    end: number;
  };
  stopAt?: number;
}) {
  const frames: Frame[] = [];
  const declarations: ScannedDeclaration[] = [];
  let statementStart = range.start;
  let parenDepth = 0;
  let cursor = range.start;
  const limit = Math.min(stopAt, range.end);
  while (cursor < limit) {
    const character = text[cursor];
    if (character === "/" && text[cursor + 1] === "*") {
      cursor = skipComment({
        text,
        at: cursor
      });
      continue;
    }

    if (character === '"' || character === "'") {
      cursor = skipString({
        text,
        at: cursor
      });
      continue;
    }

    if (character === "(") {
      parenDepth += 1;
    } else if (character === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
    } else if (parenDepth === 0 && character === "{") {
      const prelude = text.slice(statementStart, cursor).trim();
      frames.push({
        prelude,
        isRule: !prelude.startsWith("@")
      });
      statementStart = cursor + 1;
    } else if (parenDepth === 0 && character === ";") {
      closeStatement({
        text,
        frames,
        declarations,
        statementStart,
        end: cursor,
        closeEnd: cursor + 1
      });
      statementStart = cursor + 1;
    } else if (parenDepth === 0 && character === "}") {
      closeStatement({
        text,
        frames,
        declarations,
        statementStart,
        end: cursor,
        closeEnd: cursor
      });
      frames.pop();
      statementStart = cursor + 1;
    }

    cursor += 1;
  }

  return {
    frames,
    statementStart,
    declarations
  };
}

/**
 * Every declaration of every stylesheet in a file.
 *
 * @param options - The file's path and text.
 * @returns The declarations, in order.
 */
export function declarationsOf({ path, text }: { path: string; text: string }) {
  return stylesheetRanges({
    path,
    text
  }).flatMap(
    range =>
      scanStylesheet({
        text,
        range
      }).declarations
  );
}
