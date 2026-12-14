import type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
import { cssVarFit, VarFit } from "#src/css/custom-properties/fit.js";
import { customPropertyPage } from "#src/css/custom-properties/page.js";
import { customPropertyPicture } from "#src/css/custom-properties/picture.js";
import { varSite } from "#src/css/custom-properties/references.js";
import { cssValueSite } from "#src/css/previews/context.js";
import type { CompletionItem } from "#src/protocol/areas/language/completion/completion.js";

const OPEN_VAR = /\bvar\(\s*$/u;

// The order of the rows: a property that fits first, one of unknown type last; one that does not fit is not offered
const PRIORITY: Readonly<Record<VarFit, number | undefined>> = {
  [VarFit.FITS]: 1,
  [VarFit.UNKNOWN]: -1,
  [VarFit.UNFIT]: undefined
};

/**
 * The custom properties a `var(` can name at the caret, filtered and ordered by whether what each holds fits the
 * property the `var()` is a value of ({@link cssVarFit}): the ones that fit first, the ones of unknown type last,
 * the ones that do not fit left out, so `border-radius: var(--` never offers a colour. Each row carries the
 * property's syntax, its picture and its page.
 *
 * @example
 *   export const completion = defineCompletion({
 *     filePatterns: ["*.svelte", "*.css"],
 *     triggerCharacters: ["(", "-"],
 *     run: ({ text, path, offset }) => cssVarCompletion({ text, path, offset, properties: TOKENS })
 *   });
 * @param options.text - The whole file.
 * @param options.path - The file's path.
 * @param options.offset - The caret.
 * @param options.properties - The custom properties the plugin defines.
 * @returns The rows, none when the caret is not in the name of a `var()` in style.
 */
export function cssVarCompletion({
  text,
  path,
  offset,
  properties
}: {
  text: string;
  path: string;
  offset: number;
  properties: readonly CssCustomProperty[];
}) {
  const site = cssValueSite({
    text,
    path,
    offset
  });
  const open = site === undefined ? undefined : OPEN_VAR.exec(text.slice(site.valueStart, site.replaceStart));
  if (site === undefined || open === null || open === undefined) {
    return [];
  }

  const { property } = varSite({
    text,
    path,
    offset: site.valueStart + open.index
  }) ?? { property: undefined };
  return properties.flatMap(defined => {
    const priority =
      PRIORITY[
        cssVarFit({
          property,
          syntax: defined.syntax
        })
      ];
    if (priority === undefined) {
      return [];
    }

    const svg = customPropertyPicture({
      property: property ?? defined.name,
      defined
    });
    const row: CompletionItem = {
      label: defined.name,
      priority,
      insertText: defined.name,
      replaceStart: site.replaceStart,
      replaceEnd: site.replaceEnd,
      ...(defined.syntax === undefined ? {} : { detail: defined.syntax }),
      documentation: customPropertyPage({
        property: property ?? defined.name,
        defined
      }),
      ...(svg === undefined
        ? {}
        : {
            image: {
              svg
            }
          })
    };
    return [row];
  });
}
