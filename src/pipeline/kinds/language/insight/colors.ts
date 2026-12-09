import { z } from "zod";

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
import type { LanguageDocument, TextRange } from "#src/protocol/areas/language/document/language-document.js";
import type { ColorInformation } from "#src/protocol/areas/language/insight/colors.js";

type ColorsRun = (document: LanguageDocument) => MaybePromise<readonly ColorInformation[]>;

/** The color the user picked for a stretch of a document, which `present` writes as text. */
export type ColorChange = LanguageDocument & TextRange & Pick<ColorInformation, "color">;

type ColorsPresent = (change: ColorChange) => MaybePromise<string | null>;

/** What a colors entrypoint says about itself: its files, where their colors are, and how a picked one is written. */
const colorsOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<ColorsRun>(),
  /** The text for a picked color; left out, the color as `#rrggbb` (`#rrggbbaa` when it is not opaque). */
  present: runSchema<ColorsPresent>().optional()
});

/** The options of a colors provider as an entrypoint writes them. */
export type ColorsOptions = z.input<typeof colorsOptionsSchema>;

/** The host's class: a color square in the gutter, which opens the IDE's color picker. */
export const COLOR_MARKER_CLASS = hostClass("colors.HostColorLineMarkerProvider");

/** The key of `intellij-svelte.properties` the host reads the colors providers from. */
export const COLORS_PROPERTY = "colors";
const EXPORT_NAME = "colors";
const ANY_LANGUAGE = "";

/** `<name>.colors.ts`: the colors a document names, each with a swatch in the gutter that picks another. */
export const colorsKind = {
  kind: "colors",
  pattern: /^(?<name>[\w-]+)\.colors$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: colorsOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns } = await readOptions();
    return {
      name,
      file,
      filePatterns
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "codeInsight.lineMarkerProvider",
            attributes: {
              language: ANY_LANGUAGE,
              implementationClass: COLOR_MARKER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "colorsFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: COLORS_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof colorsOptionsSchema, PlannedProvider>;
