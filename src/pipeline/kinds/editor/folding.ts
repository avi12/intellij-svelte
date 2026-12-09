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
import type { FoldingRange } from "#src/protocol/areas/editor/markers/folding.js";
import type { LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";

type FoldingRun = (document: LanguageDocument) => MaybePromise<readonly FoldingRange[] | null | undefined>;

/** What a folding entrypoint says about itself: the files it folds, and the ranges of one. */
const foldingOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<FoldingRun>()
});

/** The options of a folding provider as an entrypoint writes them. */
export type FoldingOptions = z.input<typeof foldingOptionsSchema>;

/** The host's folding builder, which asks every provider that covers the file. */
export const FOLDING_BUILDER_CLASS = hostClass("folding.HostFoldingBuilder");

/** The key of `intellij-svelte.properties` the host reads the folding providers from. */
export const FOLDING_PROPERTY = "folding";
const EXPORT_NAME = "folding";
const ANY_LANGUAGE = "";

/** `<name>.folding.ts`: stretches of a file the editor can fold away behind a placeholder. */
export const foldingKind = {
  kind: "folding",
  pattern: /^(?<name>[\w-]+)\.folding$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: foldingOptionsSchema,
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
            name: "lang.foldingBuilder",
            attributes: {
              language: ANY_LANGUAGE,
              implementationClass: FOLDING_BUILDER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "foldingFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: FOLDING_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof foldingOptionsSchema, PlannedProvider>;
