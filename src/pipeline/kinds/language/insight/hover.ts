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
import type { DocumentPosition } from "#src/protocol/areas/language/document/language-document.js";
import type { Hover } from "#src/protocol/areas/language/insight/hover.js";

type HoverRun = (position: DocumentPosition) => MaybePromise<Hover | null | undefined>;

/** What a hover entrypoint says about itself: the files it documents, and the documentation of a place in one. */
const hoverOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<HoverRun>()
});

/** The options of a hover provider as an entrypoint writes them. */
export type HoverOptions = z.input<typeof hoverOptionsSchema>;

/** The host's provider of documentation targets, which asks every provider that covers the file. */
export const HOVER_TARGET_PROVIDER_CLASS = hostClass("hover.HostDocumentationTargetProvider");

/** The key of `intellij-svelte.properties` the host reads the hover providers from. */
export const HOVER_PROPERTY = "hover";
const EXPORT_NAME = "hover";

/** `<name>.hover.ts`: the documentation shown for the text under the pointer, or at the caret on Ctrl+Q. */
export const hoverKind = {
  kind: "hover",
  pattern: /^(?<name>[\w-]+)\.hover$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: hoverOptionsSchema,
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
            name: "platform.backend.documentation.targetProvider",
            attributes: {
              implementation: HOVER_TARGET_PROVIDER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "hoverFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: HOVER_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof hoverOptionsSchema, PlannedProvider>;
