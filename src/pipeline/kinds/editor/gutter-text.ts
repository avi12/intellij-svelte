import { z } from "zod";

import type { GutterTextLine } from "#src/ide/editor/gutter/gutter-text-line.js";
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
import type { LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";

type GutterTextRun = (document: LanguageDocument) => MaybePromise<readonly GutterTextLine[] | null | undefined>;

/** What a gutter text entrypoint says about itself: the files it annotates, and the text beside each line of one. */
const gutterTextOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<GutterTextRun>()
});

/** The options of a gutter text provider as an entrypoint writes them. */
export type GutterTextOptions = z.input<typeof gutterTextOptionsSchema>;

/** The host's activity that keeps the gutter text columns of every open editor current. */
const GUTTER_TEXT_ACTIVITY_CLASS = hostClass("gutter.text.GutterTextStartupActivity");

/** The key of `intellij-svelte.properties` the host reads the gutter text providers from. */
const GUTTER_TEXT_PROPERTY = "gutterText";
const EXPORT_NAME = "gutterText";

/** `<name>.gutter-text.ts`: a column of text in the gutter beside the lines (as VCS blame draws), one per provider. */
export const gutterTextKind = {
  kind: "gutter-text",
  pattern: /^(?<name>[\w-]+)\.gutter-text$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: gutterTextOptionsSchema,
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
            name: "postStartupActivity",
            attributes: {
              implementation: GUTTER_TEXT_ACTIVITY_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "gutterTextFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: GUTTER_TEXT_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof gutterTextOptionsSchema, PlannedProvider>;
