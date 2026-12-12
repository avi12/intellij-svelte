import type { WireImage } from "#src/protocol/areas/language/document/language-document.js";

/** A cursor a plugin adds, or a built-in one it draws its own way. */
export interface CustomCursor {
  /** The picture, `{ svg }` or `{ png }` (base64), as completion rows and hovers show it. */
  image: Extract<WireImage, { svg: string } | { png: string }>;
  /** The pixel of the picture that is the pointer. */
  hotspot?:
    | {
        x: number;
        y: number;
      }
    | undefined;
  /** One line for the hover. */
  description?: string | undefined;
}

const registered = new Map<string, CustomCursor>();

/**
 * Registers the cursors a plugin defines, by the name a stylesheet writes after `cursor:` (`-winui-hand`, `grab`...).
 * Once, at the module's top level: every completion and hover of `intellij-svelte/css/previews` then knows them. A name
 * that is also a CSS keyword is drawn with this picture instead of the built-in one; calling again replaces a name.
 *
 * @example
 *   defineCursors({ "-app-eyedropper": { image: { svg: "<svg .../>" }, hotspot: { x: 2, y: 14 } } });
 * @param table - The cursors by name.
 */
export function defineCursors(table: Readonly<Record<string, CustomCursor>>) {
  for (const [name, cursor] of Object.entries(table)) {
    registered.set(name, cursor);
  }
}

/** The cursors registered so far, by name. */
export function definedCursors() {
  return registered;
}
