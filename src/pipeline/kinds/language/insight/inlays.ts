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
import type { LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";
import type { Inlay } from "#src/protocol/areas/language/insight/inlays.js";

type InlaysRun = (document: LanguageDocument) => MaybePromise<readonly Inlay[]>;

/** What an inlays entrypoint says about itself: the files it draws in, and what it draws. */
const inlaysOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<InlaysRun>()
});

/** The options of an inlays provider as an entrypoint writes them. */
export type InlaysOptions = z.input<typeof inlaysOptionsSchema>;

/** The host's activity that keeps the pictures of every open editor current. */
export const INLAY_ACTIVITY_CLASS = hostClass("inlays.InlayStartupActivity");

/** The key of `intellij-svelte.properties` the host reads the inlays providers from. */
export const INLAYS_PROPERTY = "inlays";
const EXPORT_NAME = "inlays";

/** `<name>.inlays.ts`: small pictures inside the lines of a file (a colour swatch, an icon preview). */
export const inlaysKind = {
  kind: "inlays",
  pattern: /^(?<name>[\w-]+)\.inlays$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: inlaysOptionsSchema,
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
              implementation: INLAY_ACTIVITY_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "inlaysFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: INLAYS_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof inlaysOptionsSchema, PlannedProvider>;
