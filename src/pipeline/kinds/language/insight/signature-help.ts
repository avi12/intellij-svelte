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
import type { SignatureHelp } from "#src/protocol/areas/language/completion/signature-help.js";
import type { DocumentPosition } from "#src/protocol/areas/language/document/language-document.js";

type SignatureHelpRun = (position: DocumentPosition) => MaybePromise<SignatureHelp | null | undefined>;

const signatureHelpOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  run: runSchema<SignatureHelpRun>()
});

/** The options of a signature help provider as an entrypoint writes them. */
export type SignatureHelpOptions = z.input<typeof signatureHelpOptionsSchema>;

/** The host's parameter info handler, which asks every provider that covers the file. */
const PARAMETER_INFO_CLASS = hostClass("insight.HostParameterInfoHandler");

/** The key of `intellij-svelte.properties` the host reads the signature help providers from. */
const SIGNATURE_HELP_PROPERTY = "signatureHelp";
const EXPORT_NAME = "signatureHelp";
const ANY_LANGUAGE = "";

/** `<name>.signature-help.ts`: the parameter info popup (Ctrl+P) of calls in the files it covers. */
export const signatureHelpKind = {
  kind: "signature-help",
  pattern: /^(?<name>[\w-]+)\.signature-help$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: signatureHelpOptionsSchema,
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
            name: "codeInsight.parameterInfo",
            attributes: {
              language: ANY_LANGUAGE,
              implementationClass: PARAMETER_INFO_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "signatureHelpFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: SIGNATURE_HELP_PROPERTY,
      planned
    })
} satisfies EntrypointKindDefinition<typeof signatureHelpOptionsSchema, PlannedProvider>;
