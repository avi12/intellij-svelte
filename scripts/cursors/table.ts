import { CURSORS } from "#src/css/previews/drawings/cursors.js";

/** The drawings the host makes its cursors of, relative to the repository. */
export const CURSOR_FILE = "host/src/main/resources/intellij-svelte/cursors.json";

// `auto` is the cursor of its kind, and the system draws an arrow better than any picture
const NEVER_DRAWN = new Set(["auto", "default"]);

/**
 * The text of {@link CURSOR_FILE}: each `cursor` keyword to the drawing its row in a CSS completion has, so what a
 * stylesheet asks for and what the pointer shows are one picture.
 *
 * @example
 *   writeFileSync(CURSOR_FILE, cursorTable());
 */
export function cursorTable() {
  const drawings = [...CURSORS].filter(([keyword]) => !NEVER_DRAWN.has(keyword));
  return `${JSON.stringify(Object.fromEntries(drawings), undefined, 2)}\n`;
}
