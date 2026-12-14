import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PLUGIN_ID_TOKEN } from "#src/pipeline/host/host-contract.js";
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
export type InlayHintsOptions = z.input<typeof inlaysOptionsSchema>;

/** The host's activity that keeps the pictures of every open editor current. */
export const INLAY_ACTIVITY_CLASS = hostClass("inlays.InlayStartupActivity");

/** The host's provider of the IDE's declarative inlay hints, which draws every text hint of the plugin. */
export const HINTS_PROVIDER_CLASS = hostClass("inlays.hints.HostHintsProvider");

/** The host's language that stands for every language, the one the hints provider is listed under. */
export const HINTS_LANGUAGE_PROVIDER_CLASS = hostClass("inlays.hints.HintsLanguageProvider");

/** The host's handler of a click on a text hint that opens a file. */
export const HINT_CLICK_HANDLER_CLASS = hostClass("inlays.hints.HintClickHandler");

/** The id of the plugin's hints language and provider; `HINTS_ID_SUFFIX` of `HintsLanguage.kt` says the same. */
export const HINTS_ID = `${PLUGIN_ID_TOKEN}.hints`;
const HINTS_BUNDLE = "messages.HostHintsBundle";

/** The key of `intellij-svelte.properties` the host reads the inlays providers from. */
export const INLAYS_PROPERTY = "inlays";
const EXPORT_NAME = "inlays";

/** `<name>.inlay-hints.ts`: small pictures inside the lines of a file (a colour swatch, an icon preview). */
export const inlaysKind = {
  kind: "inlay-hints",
  pattern: /^(?<name>[\w-]+)\.inlay-hints$/u,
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
        : [
            ...element({
              name: "postStartupActivity",
              attributes: {
                implementation: INLAY_ACTIVITY_CLASS
              }
            }),
            // Text hints are the IDE's declarative hints, so its settings list them with a switch and a hint's menu
            // turns them off; pictures stay the host's own inlays, which that API cannot draw
            ...element({
              name: "metaLanguageProvider",
              attributes: {
                implementation: HINTS_LANGUAGE_PROVIDER_CLASS
              }
            }),
            ...element({
              name: "codeInsight.declarativeInlayProvider",
              attributes: {
                language: HINTS_ID,
                providerId: HINTS_ID,
                implementationClass: HINTS_PROVIDER_CLASS,
                isEnabledByDefault: "true",
                group: "VALUES_GROUP",
                bundle: HINTS_BUNDLE,
                nameKey: "hints.name",
                descriptionKey: "hints.description"
              }
            }),
            ...element({
              name: "codeInsight.inlayActionHandler",
              attributes: {
                handlerId: `${HINTS_ID}.open`,
                implementationClass: HINT_CLICK_HANDLER_CLASS
              }
            })
          ]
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
