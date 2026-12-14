import { cssVarCompletion } from "#src/css/custom-properties/completion.js";
import type { CssCustomProperty } from "#src/css/custom-properties/custom-property.js";
import { cssVarDiagnostics } from "#src/css/custom-properties/diagnostics.js";
import { customPropertyPage } from "#src/css/custom-properties/page.js";
import { cssVarReferences } from "#src/css/custom-properties/references.js";
import { cssVarValueInlays } from "#src/css/previews/custom/var-value-hints.js";
import type { DocumentPosition, LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";

/** The files a custom properties file covers when it names none: stylesheets and the markup that holds style. */
const STYLE_FILES = ["*.css", "*.pcss", "*.scss", "*.sass", "*.less", "*.svelte", "*.html", "*.vue"];
const TRIGGERS = ["(", "-"];

/** What a plugin gives in `<name>.css-properties.ts`. */
export interface CssPropertiesOptions {
  /** Globs on the file name; stylesheets, `.svelte`, `.html` and `.vue` when left out. */
  readonly filePatterns?: readonly string[] | undefined;
  /** The custom properties, or a function asked on each use when they change while the plugin runs. */
  readonly properties: readonly CssCustomProperty[] | (() => readonly CssCustomProperty[]);
  /** Whether a non-colour value is shown inline before each `var()`; on when left out, a function for a live setting. */
  readonly hasValueHints?: boolean | (() => boolean) | undefined;
}

function resolved<Value>(value: Value | (() => Value)) {
  return value instanceof Function ? value() : value;
}

/**
 * The custom properties a plugin defines (design tokens, theme resources), each with the `@property` syntax of what
 * it holds and its value. Exported from `<name>.css-properties.ts`, the framework makes every `var()` feature of them:
 * completion that offers only what fits the property (`border-radius: var(--` never lists a colour), a warning on a
 * `var()` whose type the property does not take, a picture in the gutter, the hover page, and the value inline.
 *
 * @example
 *   // src/entrypoints/tokens.css-properties.ts
 *   export default defineCssProperties({
 *     properties: [{ name: "--accent-fill", syntax: "<color>", light: "#005fb8", dark: "#60cdff" }]
 *   });
 * @param options - The properties, the files, and whether values are shown inline.
 * @returns The options of each feature the file feeds.
 */
export function defineCssProperties({
  filePatterns = STYLE_FILES,
  properties,
  hasValueHints = true
}: CssPropertiesOptions) {
  function current() {
    return resolved(properties);
  }

  function pageAt({ text, path, offset }: DocumentPosition) {
    const reference = cssVarReferences({
      text,
      path,
      properties: current()
    }).find(({ start, end }) => start <= offset && offset <= end);
    const defined = reference?.defined;
    return reference === undefined || defined === undefined
      ? undefined
      : {
          start: reference.start,
          end: reference.end,
          html: customPropertyPage({
            property: reference.property ?? defined.name,
            defined,
            isAtHint: true
          })
        };
  }

  return {
    filePatterns,
    completion: {
      filePatterns,
      triggerCharacters: TRIGGERS,
      run: (position: DocumentPosition) =>
        cssVarCompletion({
          ...position,
          properties: current()
        })
    },
    diagnostics: {
      filePatterns,
      displayName: "Custom property of the wrong type",
      run: ({ text, path }: LanguageDocument) =>
        cssVarDiagnostics({
          text,
          path,
          properties: current()
        })
    },
    markers: {
      filePatterns,
      run: ({ text, path }: LanguageDocument) =>
        cssVarReferences({
          text,
          path,
          properties: current()
        }).flatMap(({ start, name, picture }) =>
          picture === undefined
            ? []
            : [
                {
                  offset: start,
                  icon: {
                    svg: picture
                  },
                  tooltip: name
                }
              ]
        )
    },
    hover: {
      filePatterns,
      run: pageAt
    },
    inlays: {
      filePatterns,
      run: ({ text, path }: LanguageDocument) =>
        cssVarValueInlays({
          text,
          path,
          properties: current(),
          isEnabled: resolved(hasValueHints)
        })
    }
  };
}
