// Helpers for the offsets language providers work in: UTF-16 code units from
// the start of the text, as the indexes of a JavaScript string are. Lines and
// columns count from zero.

const LINE_BREAK = "\n";
const WORD = /[\p{L}\p{N}_]+/gu;

/**
 * Every match of a pattern in a text, each with its range; what a provider
 * that finds things by a regular expression returns ranges from.
 *
 * @example
 * for (const { start, end, groups } of matchRanges({ text, pattern: /#(?<hex>[0-9a-f]{6})\b/i })) {
 *   // text.slice(start, end) is the match, groups.hex its named group
 * }
 * @param options - The text and the pattern; the pattern is applied globally whatever its flags say.
 * @returns The matches, in order.
 */
export function matchRanges({ text, pattern }: { text: string; pattern: RegExp }) {
  const global = pattern.global ? pattern : new RegExp(pattern.source, `${pattern.flags}g`);
  return Array.from(text.matchAll(global), match => ({
    start: match.index,
    end: match.index + match[0].length,
    text: match[0],
    captures: match.slice(1),
    groups: {
      ...match.groups
    }
  }));
}

/**
 * The line and column of an offset, both from zero.
 *
 * @example
 * positionAt({ text: "one\ntwo", offset: 5 }); // { line: 1, column: 1 }
 * @param options - The text and an offset in it; one past the end counts as the end.
 * @returns The position.
 */
export function positionAt({ text, offset }: { text: string; offset: number }) {
  const before = text.slice(0, Math.max(0, offset));
  const lineStart = before.lastIndexOf(LINE_BREAK) + 1;
  return {
    line: before.split(LINE_BREAK).length - 1,
    column: before.length - lineStart
  };
}

/**
 * The offset of a line and column, both from zero.
 *
 * @example
 * offsetAt({ text: "one\ntwo", line: 1, column: 1 }); // 5
 * @param options - The text and a position in it; a column past the end of its line is the end of the line.
 * @returns The offset, or the length of the text for a line it does not have.
 */
export function offsetAt({ text, line, column = 0 }: { text: string; line: number; column?: number }) {
  let lineStart = 0;
  for (let index = 0; index < line; index++) {
    const lineBreak = text.indexOf(LINE_BREAK, lineStart);
    if (lineBreak === -1) {
      return text.length;
    }

    lineStart = lineBreak + 1;
  }

  const nextBreak = text.indexOf(LINE_BREAK, lineStart);
  const lineEnd = nextBreak === -1 ? text.length : nextBreak;
  return Math.min(lineStart + Math.max(0, column), lineEnd);
}

/**
 * The word an offset is in or touches: letters, digits and underscores.
 *
 * @example
 * wordAt({ text: "say hello", offset: 6 }); // { start: 4, end: 9, text: "hello" }
 * @param options - The text and an offset in it.
 * @returns The word with its range, or null between words.
 */
export function wordAt({ text, offset }: { text: string; offset: number }) {
  const lineStart = text.lastIndexOf(LINE_BREAK, offset - 1) + 1;
  const nextBreak = text.indexOf(LINE_BREAK, offset);
  const line = text.slice(lineStart, nextBreak === -1 ? text.length : nextBreak);
  for (const match of line.matchAll(WORD)) {
    const start = lineStart + match.index;
    const end = start + match[0].length;
    const isAtOffset = start <= offset && offset <= end;
    if (isAtOffset) {
      return {
        start,
        end,
        text: match[0]
      };
    }
  }

  return null;
}
