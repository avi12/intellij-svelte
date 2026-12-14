import { SymbolKind } from "#src/language/documentation/locate.js";
import { symbolDocHtml } from "#src/language/documentation/symbol-docs.js";
import type { SymbolLink } from "#src/language/documentation/symbol-docs.js";

import { attributeValues } from "./attribute-values.ts";
import type { AttributeValue } from "./attribute-values.ts";

/** The picture of one value, and what its page says beside it. */
export interface ValuePicture {
  /**
   * A 16 by 16 SVG of the value; draw it in `currentColor` and the IDE paints it in the editor's text colour. Without
   * one the value is listed text-only: its completion row and hover page, with no icon and no gutter mark.
   */
  svg?: string;
  /** What the value means; "A value of <attribute>." when left out. */
  description?: string;
  /** A link to the value's reference. */
  url?: string;
  /** The text of that link; "Documentation" when left out. */
  label?: string;
  /** More links, shown with `url` in one row. */
  links?: readonly SymbolLink[];
}

/** Where a value is written: the tag and the attribute it belongs to. */
export interface ValuePlace {
  tag: string;
  attribute: string;
}

/** The options of {@link defineValuePictures}. */
export interface ValuePicturesOptions {
  /** The files whose values get pictures, as every language provider names them: `["*.svelte"]`. */
  filePatterns: readonly string[];
  /** The page of a value of an attribute, its picture optional; undefined where the attribute or value has none. */
  picture(value: ValuePlace & { value: string }): ValuePicture | undefined;
  /** The values completion offers for an attribute (an enum's members); none when left out. */
  values?(place: ValuePlace): readonly string[];
}

/** A value with its picture, its range and the page every surface shows for it. */
export interface ValuePage {
  start: number;
  end: number;
  value: string;
  /** The value's picture; undefined for a value listed text-only. */
  svg?: string;
  /** The page as HTML: the picture above the value's name, description and links. */
  html: string;
}

// What opens the completion list in a value as it is typed: its quotes and a space between words
const VALUE_TRIGGERS = ['"', "'", " "] as const;

/**
 * `<name>.values.ts`: one page per value of an attribute, shown everywhere the value is: the hover page, the
 * documentation of its completion row and, with the value's picture, the row's icon and a gutter icon beside each line
 * that writes it, all composed by one path from what the plugin supplies per value (an SVG, a description, a link). A
 * value without an SVG is listed text-only. The file is the hover, completion and markers provider of those values at
 * once; its pages read like {@link defineSymbolDocs} value pages.
 *
 * @example
 *   // entrypoints/stretch.values.ts
 *   const STRETCH = { Fill: { svg: FILL_SVG, url: "https://learn.microsoft.com/…/stretch" }, None: { svg: NONE_SVG } };
 *   export const values = defineValuePictures({ filePatterns: ["*.svelte"], picture: ({ attribute, value }) => attribute === "stretch" ? STRETCH[value] : undefined, values: ({ attribute }) => attribute === "stretch" ? Object.keys(STRETCH) : [] });
 * @param options - The `filePatterns`, the `picture` of a value, and the `values` completion lists for an attribute.
 * @returns The definition the build reads: the `hover`, `completion` and `markers` providers, and `pageAt`.
 */
export function defineValuePictures({ filePatterns, picture, values = () => [] }: ValuePicturesOptions) {
  function pageOf(found: AttributeValue) {
    const drawn = picture(found);
    if (drawn === undefined) {
      return undefined;
    }

    const html = symbolDocHtml({
      doc: {
        kind: SymbolKind.MARKUP_ATTRIBUTE_VALUE,
        name: found.value,
        parent: found.attribute,
        owner: found.tag,
        title: `${found.attribute}: ${found.value}`,
        description: drawn.description ?? `A value of ${found.attribute}.`,
        ...(drawn.svg === undefined ? {} : { picture: drawn.svg }),
        ...(drawn.url === undefined ? {} : { url: drawn.url }),
        ...(drawn.label === undefined ? {} : { label: drawn.label }),
        ...(drawn.links === undefined ? {} : { links: drawn.links })
      }
    });
    return {
      start: found.start,
      end: found.end,
      value: found.value,
      ...(drawn.svg === undefined ? {} : { svg: drawn.svg }),
      html
    } satisfies ValuePage;
  }

  function valueAt({ text, offset }: { text: string; offset: number }) {
    return attributeValues(text).find(({ start, end }) => start <= offset && offset <= end);
  }

  function pageAt({ text, offset }: { text: string; offset: number }) {
    const found = valueAt({
      text,
      offset
    });
    return found === undefined ? undefined : pageOf(found);
  }

  function hover({ text, offset }: { text: string; offset: number }) {
    const page = pageAt({
      text,
      offset
    });
    return page === undefined
      ? null
      : {
          start: page.start,
          end: page.end,
          html: page.html
        };
  }

  // The attribute's values, each with its page as the documentation and its picture, where it has one, as the row icon
  function completion({ text, offset }: { text: string; offset: number }) {
    const found = valueAt({
      text,
      offset
    });
    if (found === undefined) {
      return [];
    }

    return values(found).flatMap(value => {
      const page = pageOf({
        ...found,
        value
      });
      return page === undefined
        ? []
        : [
            {
              label: value,
              ...(page.svg === undefined
                ? {}
                : {
                    image: {
                      svg: page.svg
                    }
                  }),
              documentation: page.html,
              enrich: true,
              insertText: value,
              replaceStart: found.start,
              replaceEnd: found.end
            }
          ];
    });
  }

  // A gutter icon of each written value that has a picture, its page in the popup a click opens
  function markers({ text }: { text: string }) {
    return attributeValues(text).flatMap(found => {
      const page = pageOf(found);
      return page?.svg === undefined
        ? []
        : [
            {
              offset: page.start,
              icon: {
                svg: page.svg
              },
              tooltip: `${found.attribute}: ${page.value}`,
              popup: page.html
            }
          ];
    });
  }

  return {
    filePatterns,
    pageAt,
    hover: {
      filePatterns,
      run: hover
    },
    completion: {
      filePatterns,
      triggerCharacters: VALUE_TRIGGERS,
      run: completion
    },
    markers: {
      filePatterns,
      run: markers
    }
  };
}
