import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import {
  filePatternsSchema,
  providerEntryModule,
  providerProperties,
  runSchema
} from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { Intention } from "#src/protocol/areas/language/completion/intentions.js";
import type { DocumentPosition } from "#src/protocol/areas/language/document/language-document.js";

type IntentionsRun = (position: DocumentPosition) => MaybePromise<readonly Intention[] | null | undefined>;

/** What an intentions entrypoint says about itself: the files it acts on, and the actions available at the caret. */
const intentionsOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<IntentionsRun>()
});

/** The options of an intentions provider as an entrypoint writes them. */
export type CodeActionsOptions = z.input<typeof intentionsOptionsSchema>;

/** The host's intention action, which asks every provider that covers the file. */
export const INTENTION_ACTION_CLASS = hostClass("intentions.HostIntentionAction");

/** The key of `intellij-svelte.properties` the host reads the intentions providers from. */
export const INTENTIONS_PROPERTY = "intentions";
const EXPORT_NAME = "intentions";
const CATEGORY = PACKAGE_NAME;

/** `<name>.code-actions.ts`: the actions of the Alt+Enter menu at the caret, each a title and text edits. */
export const intentionsKind = {
  kind: "code-actions",
  pattern: /^(?<name>[\w-]+)\.code-actions$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: intentionsOptionsSchema,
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
            name: "intentionAction",
            attributes: {},
            body: [`<className>${INTENTION_ACTION_CLASS}</className>`, `<category>${CATEGORY}</category>`]
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "intentionsFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: INTENTIONS_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof intentionsOptionsSchema, PlannedProvider>;
