import { cssValueSite } from "#src/css/previews/context.js";
import { definedCursors } from "#src/css/previews/cursor/custom-cursors.js";
import type { CustomCursor } from "#src/css/previews/cursor/custom-cursors.js";
import { cursorUrlCompletion } from "#src/css/previews/cursor/url-completion.js";
import { iconSvg } from "#src/css/previews/drawings/svg.js";
import { keywordDrawing, PROPERTY_PREVIEWS } from "#src/css/previews/drawings/tables.js";
import { FONT_FAMILIES } from "#src/css/previews/drawings/text.js";
import { readThemeColors } from "#src/ide/project/workspace/workspace.js";
import type { CompletionItem } from "#src/protocol/areas/language/completion/completion.js";

const FALLBACK_FOREGROUND = "#808080";
const FONT_FAMILY_PROPERTY = "font-family";
const CURSOR_PROPERTY = "cursor";

export { defineCursors } from "#src/css/previews/cursor/custom-cursors.js";
export type { CustomCursor } from "#src/css/previews/cursor/custom-cursors.js";
export { cssValueFunctionRows, cssValueHover, cssValueInlays, valuePicture } from "#src/css/previews/values/index.js";
export { cssCustomValues } from "#src/css/previews/custom/custom-values.js";
export type { CssCustomData, ValueDecoration } from "#src/css/previews/custom/custom-values.js";
export { cssVarCompletion } from "#src/css/custom-properties/completion.js";
export type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
export { CssDataType, syntaxDataTypes } from "#src/css/custom-properties/data-types.js";
export { cssVarDiagnostics } from "#src/css/custom-properties/diagnostics.js";
export { cssVarFit, propertyDataTypes, VarFit } from "#src/css/custom-properties/fit.js";
export { customPropertyPicture } from "#src/css/custom-properties/picture.js";
export { cssVarReferences } from "#src/css/custom-properties/references.js";
export { cssVarValueInlays, varValueHint } from "#src/css/previews/custom/var-value-hints.js";
export { cursorHover } from "#src/css/previews/cursor/hover.js";
export { cursorInlays } from "#src/css/previews/cursor/inlays.js";
export { cursorUrlCompletion } from "#src/css/previews/cursor/url-completion.js";
export { loadCursorFile } from "#src/css/previews/cursor/files/load.js";
export type { CursorFile } from "#src/css/previews/cursor/files/load.js";

interface Row {
  label: string;
  imageId?: string;
  fontFamily?: string;
}

interface Preview {
  rows: readonly Row[];
  images: Record<string, { svg: string }>;
}

const previews = new Map<string, Preview>();

let knownForeground: string | undefined;

async function readForeground() {
  try {
    knownForeground = (await readThemeColors()).foreground;
  } catch {
    knownForeground ??= FALLBACK_FOREGROUND;
  }
  return knownForeground;
}

// The first ask waits for the IDE; every later one answers from what it last said and refreshes it behind, so a
// completion never waits on the host for a color
async function foregroundOf(given: string | undefined) {
  if (given !== undefined) {
    return given;
  }

  if (knownForeground === undefined) {
    return readForeground();
  }

  void readForeground();
  return knownForeground;
}

function previewOf({ property, foreground }: { property: string; foreground: string }) {
  const key = `${foreground}|${property}`;
  const known = previews.get(key);
  if (known !== undefined) {
    return known;
  }

  const drawings = PROPERTY_PREVIEWS.get(property);
  const preview: Preview =
    property === FONT_FAMILY_PROPERTY
      ? {
          rows: [...FONT_FAMILIES].map(([label, fontFamily]) => ({
            label,
            fontFamily
          })),
          images: {}
        }
      : {
          rows: [...(drawings?.keys() ?? [])].map(label => ({
            label,
            imageId: `${property}:${label}`
          })),
          images: Object.fromEntries(
            [...(drawings?.keys() ?? [])].flatMap(label => {
              const drawing = keywordDrawing({
                property,
                keyword: label
              });
              return drawing === undefined
                ? []
                : [
                    [
                      `${property}:${label}`,
                      {
                        svg: iconSvg({
                          drawing,
                          foreground
                        })
                      }
                    ] as const
                  ];
            })
          )
        };
  previews.set(key, preview);
  return preview;
}

/**
 * Pictures for the values the IDE's own CSS completion offers after `property:`, in a stylesheet, a `<style>` block or a
 * `style=` attribute. Each row enriches the IDE's row of the same name, so no value shows twice and nothing the IDE
 * already draws (colors, for one) is touched. Cursors, border and outline styles, text decorations, list markers,
 * easing curves, `display`, `position`, `overflow`, the flex alignments, `visibility`, the font keywords and the generic
 * font families have a picture. Drawn once per theme color and kept, so typing costs a lookup.
 *
 * @example
 *   export const completion = defineCompletion({
 *     filePatterns: ["*.svelte", "*.css"],
 *     triggerCharacters: [":", " "],
 *     run: ({ text, path, offset }) => cssValuePreviews({ text, path, offset })
 *   });
 * @param options.text - The whole file.
 * @param options.path - The file's path; a `.css` file is all style, anything else only inside `<style>` and `style=`.
 * @param options.offset - The caret.
 * @param options.foreground - The color the drawings use; the editor's text color when left out.
 * @returns The rows and the pictures they share, or no rows when the caret is not in a value that has pictures.
 */
export async function cssValuePreviews({
  text,
  path,
  offset,
  foreground
}: {
  text: string;
  path: string;
  offset: number;
  foreground?: string | undefined;
}) {
  const site = cssValueSite({
    text,
    path,
    offset
  });
  const files = await cursorUrlCompletion({
    text,
    path,
    offset
  });
  if (files !== undefined) {
    return files;
  }

  const hasPictures =
    site !== undefined && (PROPERTY_PREVIEWS.has(site.property) || site.property === FONT_FAMILY_PROPERTY);
  if (!hasPictures) {
    return [];
  }

  const preview = previewOf({
    property: site.property,
    foreground: await foregroundOf(foreground)
  });
  const custom = site.property === CURSOR_PROPERTY ? definedCursors() : new Map<string, CustomCursor>();
  const rows = [
    ...preview.rows
      .filter(row => !custom.has(row.label))
      .map(row => ({
        ...row,
        enrich: true
      })),
    ...[...custom].map(([label, cursor]) => ({
      label,
      image: cursor.image,
      enrich: preview.rows.some(row => row.label === label)
    }))
  ];
  const items: CompletionItem[] = rows.map(row => ({
    ...row,
    insertText: row.label,
    replaceStart: site.replaceStart,
    replaceEnd: site.replaceEnd
  }));
  return {
    items,
    images: preview.images
  };
}
