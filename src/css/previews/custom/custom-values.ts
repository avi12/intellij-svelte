import { cssValueSite } from "#src/css/previews/context.js";
import { resolveDocLinks } from "#src/language/links/resolve.js";
import type { DocLink, DocSubject } from "#src/language/links/resolve.js";
import type { CompletionItem } from "#src/protocol/areas/language/completion/completion.js";

/**
 * The CSS custom data a plugin already ships to the IDE (`css.customData` of VS Code, version 1.1): the properties it
 * adds, and for each the values it allows. The same object feeds the IDE's own documentation and the rows here.
 */
export interface CssCustomData {
  properties: readonly {
    name: string;
    description?: string | undefined;
    values?:
      | readonly {
          name: string;
          description?: string | undefined;
        }[]
      | undefined;
  }[];
}

/** What a plugin adds to one value's row beyond the name and description the data gives. */
export type ValueDecoration = Pick<CompletionItem, "image" | "imageId" | "fontFamily" | "detail" | "documentation">;

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function documentationOf({ description, links }: { description: string | undefined; links: readonly DocLink[] }) {
  const parts = [
    ...(description === undefined ? [] : [`<p>${escapeHtml(description)}</p>`]),
    ...links.map(({ url, label }) => `<p><a href="${escapeHtml(url)}">${escapeHtml(label)}</a></p>`)
  ];
  return parts.length === 0 ? undefined : parts.join("");
}

/**
 * The discrete values a plugin declares for its own CSS properties, offered after `property:` in a stylesheet, a
 * `<style>` block or a `style=` attribute. The values come from the plugin's CSS data (the `values` of a property), so
 * the IDE's documentation and this completion read one source. Each row carries the value's description and its
 * documentation links (the MDN page of a standard symbol, plus whatever `links` adds), and `decorate` may give it a
 * picture.
 *
 * @example
 *   export const completion = defineCompletion({
 *     filePatterns: ["*.svelte", "*.css"],
 *     triggerCharacters: [":", " "],
 *     run: ({ text, path, offset }) => cssCustomValues({ text, path, offset, data: cssData })
 *   });
 * @param options.text - The whole file.
 * @param options.path - The file's path.
 * @param options.offset - The caret.
 * @param options.data - The plugin's CSS custom data.
 * @param options.links - The plugin's own documentation pages for a value; left out, only the web's.
 * @param options.decorate - A picture or detail for a value's row.
 * @returns The rows, none when the caret is not in a value of a property that declares values.
 */
export function cssCustomValues({
  text,
  path,
  offset,
  data,
  links,
  decorate
}: {
  text: string;
  path: string;
  offset: number;
  data: CssCustomData;
  links?: ((subject: DocSubject) => readonly DocLink[]) | undefined;
  decorate?: ((value: { property: string; value: string }) => ValueDecoration | undefined) | undefined;
}) {
  const site = cssValueSite({
    text,
    path,
    offset
  });
  const values = site === undefined ? undefined : data.properties.find(({ name }) => name === site.property)?.values;
  if (site === undefined || values === undefined) {
    return [];
  }

  return values.map(({ name, description }) => {
    const subject: DocSubject = {
      domain: "css",
      name,
      parent: site.property
    };
    const documentation = documentationOf({
      description,
      links: links?.(subject) ?? resolveDocLinks({ subject })
    });
    return {
      label: name,
      insertText: name,
      replaceStart: site.replaceStart,
      replaceEnd: site.replaceEnd,
      ...(documentation === undefined ? {} : { documentation }),
      ...decorate?.({
        property: site.property,
        value: name
      })
    } satisfies CompletionItem;
  });
}
