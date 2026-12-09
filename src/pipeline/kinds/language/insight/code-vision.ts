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
import type { LanguageDocument, TextRange } from "#src/protocol/areas/language/document/language-document.js";

/** One piece of grey text above the line of `start`; `onClick` makes it a link. */
export type CodeVisionEntry = TextRange & {
  readonly text: string;
  readonly tooltip?: string | undefined;
  onClick?(): MaybePromise<void>;
};

type CodeVisionRun = (document: LanguageDocument) => MaybePromise<readonly CodeVisionEntry[] | null | undefined>;

const codeVisionOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /** The name the IDE lists the entries under; by default the file's name in words. */
  name: z.string().min(1).optional(),
  run: runSchema<CodeVisionRun>()
});

/** The options of a code vision provider as an entrypoint writes them. */
export type CodeVisionOptions = z.input<typeof codeVisionOptionsSchema>;

interface PlannedCodeVision extends PlannedProvider {
  readonly title: string;
  readonly groupId: string;
  readonly groupName: string;
}

/** The host's provider, which asks every entrypoint that covers the file. */
const CODE_VISION_CLASS = hostClass("insight.HostCodeVisionProvider");

/** The key of `intellij-svelte.properties` the host reads the code vision providers from. */
const CODE_VISION_PROPERTY = "codeVision";
const EXPORT_NAME = "codeVision";

/** `<name>.code-vision.ts`: the clickable grey text above lines, like the usages count of a method. */
export const codeVisionKind = {
  kind: "code-vision",
  pattern: /^(?<name>[\w-]+)\.code-vision$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: codeVisionOptionsSchema,
  async plan({ entrypoint: { name, file }, config: { manifest }, readOptions }) {
    const { filePatterns, name: title = sentenceOf(name) } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      title,
      groupId: `${manifest.id}.codeVision`,
      groupName: manifest.name
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "codeInsight.daemonBoundCodeVisionProvider",
            attributes: {
              implementation: CODE_VISION_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "codeVisionFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: CODE_VISION_PROPERTY,
      planned,
      describe: ({ title, groupId, groupName }) => ({
        title,
        groupId,
        groupName
      })
    })
} satisfies EntrypointKindDefinition<typeof codeVisionOptionsSchema, PlannedCodeVision>;
