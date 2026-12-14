import { z } from "zod";

import { sentenceOf } from "#src/lib/title.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties,
  runSchema
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import { colorSchema } from "#src/protocol/areas/editor/markers/decorations.js";
import type { LanguageDocument, TextRange } from "#src/protocol/areas/language/document/language-document.js";
import { TEXT_ATTRIBUTES_KEYS } from "#src/theme/generated/theme-keys.js";
import type { TextAttributesKeyName } from "#src/theme/generated/theme-keys.js";
import { FontStyle } from "#src/theme/types.js";

/**
 * How one kind of text looks: a key of Settings > Editor > Color Scheme the user can change, with the members a
 * theme's text attributes have. Until the user changes it, it looks like `inheritsFrom` (one of the IDE's keys, such
 * as `DEFAULT_KEYWORD`, so every theme colors it) with `foreground`, `background` and `fontStyle` drawn over it.
 */
const highlightStyleSchema = z.object({
  /** Its name on the color settings page; by default the style's name in words. */
  displayName: z.string().min(1).optional(),
  /** The key it takes what it does not say from, like `DEFAULT_KEYWORD`; none is plain text. */
  inheritsFrom: z.enum(TEXT_ATTRIBUTES_KEYS).optional(),
  /** The text's colour: `#rrggbb`, a theme colour's name or `light-dark(#a, #b)`. */
  foreground: colorSchema.optional(),
  /** The colour behind the text, written as `foreground` is. */
  background: colorSchema.optional(),
  /** Bold, italic, both or neither (`FontStyle.PLAIN`). */
  fontStyle: z.enum(FontStyle).optional()
});

/** How one kind of text looks, as an entrypoint writes it. */
export type HighlightStyle = z.input<typeof highlightStyleSchema>;

/** A style's name: a word, which names its color scheme key. */
const STYLE_NAME = /^[A-Za-z][\w-]*$/u;

/** Every style by name, each name checked with a message that says how to write one. */
const stylesSchema = z.record(z.string(), highlightStyleSchema).superRefine((styles, context) => {
  for (const name of Object.keys(styles).filter(key => !STYLE_NAME.test(key))) {
    context.addIssue({
      code: "custom",
      path: [name],
      message: `the style "${name}" needs a name of one word of letters, digits, dashes and underscores, like todoKeyword`
    });
  }
});

/** One stretch of text in one of the provider's styles, or in one of the IDE's keys as it is. */
export type Highlight<StyleName extends string = string> = TextRange & {
  /** A key of `styles`, or the name of one of the IDE's keys, like `DEFAULT_KEYWORD`. */
  readonly style: StyleName | TextAttributesKeyName;
};

// Declared as a method so that a `run` typed for its own styles still fits the general options
type HighlightingRun<StyleName extends string = string> = {
  run(document: LanguageDocument): MaybePromise<readonly Highlight<StyleName>[] | null | undefined>;
}["run"];

/** What a highlighting entrypoint says about itself: the files it paints, its styles and the stretches in each. */
const highlightingOptionsSchema = z.object({
  /** Globs naming the files it paints, for example `["*.todo"]`. */
  filePatterns: filePatternsSchema,
  /**
   * Its own styles, by name; each is a key of Settings > Editor > Color Scheme. Without any, `run` paints in the
   * IDE's keys alone (`style: "DEFAULT_KEYWORD"`).
   */
  styles: stylesSchema.default({}),
  /** The stretches of a document to paint, each in a style of `styles`. */
  run: runSchema<HighlightingRun>()
});

/** The options of a highlighting provider as an entrypoint writes them. */
export type HighlightingOptions = z.input<typeof highlightingOptionsSchema>;

/** The options as `defineHighlighting` takes them: `run` returns only the names `styles` declares. */
export type HighlightingDefinition<Styles extends Readonly<Record<string, HighlightStyle>>> = Omit<
  HighlightingOptions,
  "run" | "styles"
> & {
  styles?: Styles;
  run: HighlightingRun<keyof Styles & string>;
};

/** One style as the host reads it: the key's unique name, its page name and its look. */
interface PlannedStyle extends HighlightStyle {
  readonly name: string;
  readonly key: string;
  readonly displayName: string;
}

/** A highlighting provider as the host asks it and lists its styles. */
interface PlannedHighlighting extends PlannedProvider {
  readonly styles: readonly PlannedStyle[];
  /** The plugin's name, which titles the color settings page. */
  readonly pageName: string;
}

/** The host's annotator, which paints every provider's stretches as the user edits. */
const HIGHLIGHTING_ANNOTATOR_CLASS = hostClass("highlighting.HostHighlightingAnnotator");

/** The host's page under Settings > Editor > Color Scheme, which lists every provider's styles. */
const HIGHLIGHTING_COLOR_PAGE_CLASS = hostClass("highlighting.HostHighlightingColorPage");

/** The key of `intellij-svelte.properties` the host reads the highlighting providers from. */
const HIGHLIGHTING_PROPERTY = "highlighting";
const EXPORT_NAME = "highlighting";
const ANY_LANGUAGE = "";

/**
 * The name of a style's color scheme key: unique in the IDE, and naming the key it inherits from, since a key keeps
 * the fallback it was first made with until the IDE restarts; a changed `inheritsFrom` is a new key, so it applies live.
 *
 * @example
 * styleKey({ pluginId: "todo", provider: "tasks", style: "done", inheritsFrom: "DEFAULT_LINE_COMMENT" });
 * // "todo.tasks.done.DEFAULT_LINE_COMMENT"
 * styleKey({ pluginId: "todo", provider: "tasks", style: "open", inheritsFrom: undefined }); // "todo.tasks.open"
 * @param parts - The plugin's id, the provider, the style and the key it inherits from.
 * @returns The key's external name.
 */
export function styleKey({
  pluginId,
  provider,
  style,
  inheritsFrom
}: {
  pluginId: string;
  provider: string;
  style: string;
  inheritsFrom: TextAttributesKeyName | undefined;
}) {
  return [pluginId, provider, style, inheritsFrom].filter(part => part !== undefined).join(".");
}

/**
 * `<name>.highlighting.ts`: semantic highlighting for files without a `grammar`, each stretch in a named style the
 * user can recolor in Settings > Editor > Color Scheme.
 */
export const highlightingKind = {
  kind: "highlighting",
  pattern: /^(?<name>[\w-]+)\.highlighting$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: highlightingOptionsSchema,
  async plan({ entrypoint: { name, file }, config: { manifest }, readOptions }) {
    const { filePatterns, styles } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      pageName: manifest.name,
      styles: Object.entries(styles).map(([style, look]) => ({
        ...look,
        name: style,
        key: styleKey({
          pluginId: manifest.id,
          provider: name,
          style,
          inheritsFrom: look.inheritsFrom
        }),
        displayName: look.displayName ?? sentenceOf(style)
      }))
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : [
            ...element({
              name: "externalAnnotator",
              attributes: {
                language: ANY_LANGUAGE,
                implementationClass: HIGHLIGHTING_ANNOTATOR_CLASS
              }
            }),
            ...(planned.some(({ styles }) => styles.length > 0)
              ? element({
                  name: "colorSettingsPage",
                  attributes: {
                    implementation: HIGHLIGHTING_COLOR_PAGE_CLASS
                  }
                })
              : [])
          ]
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "highlightingFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: HIGHLIGHTING_PROPERTY,
      planned,
      describe: ({ styles, pageName }) => ({
        styles,
        displayName: pageName
      })
    })
} satisfies EntrypointKindDefinition<typeof highlightingOptionsSchema, PlannedHighlighting>;
