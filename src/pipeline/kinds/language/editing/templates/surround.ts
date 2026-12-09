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
import type { PostfixResult } from "#src/protocol/areas/language/editing/postfix.js";

/** What a template's `run` is given: the document, and the selection, which starts at `start` and ends at `offset`. */
export type SurroundContext = DocumentPosition & {
  readonly selection: string;
  readonly start: number;
};

type SurroundRun = (context: SurroundContext) => MaybePromise<string | PostfixResult | null | undefined>;

const templateSchema = z.strictObject({
  /** What the Surround With list shows, such as `if (...) { }`. */
  description: z.string().min(1, 'description is what the Surround With list shows, such as "if (...) { }"'),
  run: runSchema<SurroundRun>()
});

const KEY_MESSAGE = 'a template key is a name such as "block"';

/** What a surround entrypoint says about itself: the files, the IDE languages and the templates by key. */
const surroundOptionsSchema = z.strictObject({
  filePatterns: filePatternsSchema,
  /** Ids of the IDE's languages the files have, such as `TEXT`, `JavaScript` or a language of the config. */
  languages: z
    .array(z.string().min(1))
    .min(1, 'languages names the IDE language ids of the files, such as ["TEXT"] for plain text'),
  templates: z
    .record(z.string().regex(/^[A-Za-z_]\w*$/u, KEY_MESSAGE), templateSchema)
    .refine(templates => Object.keys(templates).length > 0, `templates has at least one entry; ${KEY_MESSAGE}`)
});

/** The options of a surround entrypoint as it writes them. */
export type SurroundOptions = z.input<typeof surroundOptionsSchema>;

/** The key of `intellij-svelte.properties` the host reads the surround templates from. */
export const SURROUND_PROPERTY = "surround";
const EXPORT_NAME = "surround";

interface PlannedSurround extends PlannedProvider {
  readonly languages: readonly string[];
  readonly templates: readonly {
    key: string;
    description: string;
  }[];
}

/** `<name>.surround.ts`: Surround With (Ctrl+Alt+T) templates, the selection turned into what `run` returns. */
export const surroundKind = {
  kind: "surround",
  pattern: /^(?<name>[\w-]+)\.surround$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: surroundOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, languages, templates } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      languages,
      templates: Object.entries(templates).map(([key, { description }]) => ({
        key,
        description
      }))
    };
  },
  pluginXml: planned => ({
    extensions: [...new Set(planned.flatMap(({ languages }) => languages))].flatMap(language =>
      element({
        name: "lang.surroundDescriptor",
        attributes: {
          language,
          implementationClass: hostClass("surround.HostSurroundDescriptor")
        }
      })
    )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "surroundFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: SURROUND_PROPERTY,
      planned,
      describe: ({ languages, templates }) => ({
        languages,
        templates
      })
    })
} satisfies EntrypointKindDefinition<typeof surroundOptionsSchema, PlannedSurround>;
