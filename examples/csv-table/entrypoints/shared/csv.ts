const LINE_BREAK = "\n";
const SEPARATOR = ",";

/** The cells of each line of a simple CSV text (no quoted separators); empty lines are not rows. */
export function rowsOf(text: string) {
  return text
    .split(LINE_BREAK)
    .filter(line => line.length > 0)
    .map(line => line.split(SEPARATOR));
}

/** The edit that adds an empty row, as wide as the header, at the end of the text. */
export function appendedRow(text: string) {
  const [header = [""]] = rowsOf(text);
  const isLineOpen = text.length > 0 && !text.endsWith(LINE_BREAK);
  const row = SEPARATOR.repeat(header.length - 1);
  return {
    start: text.length,
    end: text.length,
    text: `${isLineOpen ? LINE_BREAK : ""}${row}${LINE_BREAK}`
  };
}
