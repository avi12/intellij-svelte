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
import { FormatAction } from "#src/protocol/areas/language/editing/formatter.js";
import type { FormatStyle } from "#src/protocol/areas/language/editing/formatter.js";

/** What a formatter's `run` is given: the document and the IDE's code style for its file. */
export type FormatContext = LanguageDocument & Readonly<FormatStyle>;

/** What `formatRange` is given: the formatter's context and the selection, as `start` and `end`. */
export type FormatRangeContext = FormatContext & TextRange;

type FormatterRun = (context: FormatContext) => MaybePromise<string | null | undefined>;

type FormatterRangeRun = (context: FormatRangeContext) => MaybePromise<string | null | undefined>;

function optionalRun<Run extends (input: never) => unknown>(message: string) {
  return z.custom<Run>(value => typeof value === "function", message).optional();
}

/** What a formatter entrypoint says about itself: the files it formats, and how. */
const formatterOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /** What the IDE calls the formatter in its messages; left out, the entrypoint's name. */
  name: z.string().min(1).optional(),
  run: runSchema<FormatterRun>(),
  /** The text that takes a selection's place; left out, Reformat Code on a selection is not this formatter's. */
  [FormatAction.SELECTION]: optionalRun<FormatterRangeRun>(
    "formatRange is a function that returns the text of the selection: formatRange({ text, start, end }) { return x }"
  ),
  /** The whole text with its imports tidied, for Optimize Imports; left out, the action is not offered. */
  [FormatAction.IMPORTS]: optionalRun<FormatterRun>(
    "optimizeImports is a function that returns the whole text: optimizeImports({ text }) { return text }"
  )
});

/** The options of a formatter entrypoint as it writes them. */
export type FormatterOptions = z.input<typeof formatterOptionsSchema>;

/** The host's formatting service, which asks the first entrypoint that covers the file. */
export const FORMATTING_SERVICE_CLASS = hostClass("formatting.HostFormattingService");

/** The key of `intellij-svelte.properties` the host reads the formatters from. */
export const FORMATTER_PROPERTY = "formatter";
const EXPORT_NAME = "formatter";

interface PlannedFormatter extends PlannedProvider {
  readonly displayName: string;
  readonly formatsSelection: boolean;
  readonly optimizesImports: boolean;
}

/** `<name>.formatter.ts`: what Reformat Code makes of the files it covers. */
export const formatterKind = {
  kind: "formatter",
  pattern: /^(?<name>[\w-]+)\.formatter$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: formatterOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, name: displayName = name, formatRange, optimizeImports } = await readOptions();
    return {
      formatsSelection: formatRange !== undefined,
      optimizesImports: optimizeImports !== undefined,
      name,
      file,
      filePatterns,
      displayName
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "formattingService",
            attributes: {
              implementation: FORMATTING_SERVICE_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "formatterFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: FORMATTER_PROPERTY,
      planned,
      describe: ({ displayName, formatsSelection, optimizesImports }) => ({
        name: displayName,
        formatsSelection,
        optimizesImports
      })
    })
} satisfies EntrypointKindDefinition<typeof formatterOptionsSchema, PlannedFormatter>;
