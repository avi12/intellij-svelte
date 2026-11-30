import type { TextEdit } from "#src/protocol/areas/editor/documents.js";

/**
 * Applies replacements to a text the way the IDE does: every offset counts in the text before any edit.
 *
 * @param options - The text and the edits, which must not overlap.
 * @returns The text with the edits in.
 */
export function applyTextEdits({ text, edits }: { text: string; edits: readonly TextEdit[] }) {
  let result = text;
  for (const { start, end, text: replacement } of edits.toSorted((left, right) => right.start - left.start)) {
    result = `${result.slice(0, start)}${replacement}${result.slice(end)}`;
  }

  return result;
}
