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

/** What a template's `run` is given: the document, and the expression before `.key`, which ends at `offset`. */
export type PostfixContext = DocumentPosition & {
  readonly expression: string;
  readonly start: number;
};

type PostfixRun = (context: PostfixContext) => MaybePromise<string | PostfixResult | null | undefined>;

const templateSchema = z.strictObject({
  /** What the completion list and Settings show the template turns into, such as `console.log(expr)`. */
  example: z.string().min(1, 'example shows what the template makes, such as "console.log(expr)"'),
  /** What Settings > Editor > General > Postfix Completion says about it. */
  description: z.string().min(1).optional(),
  run: runSchema<PostfixRun>()
});

const KEY_MESSAGE = 'a template key is the word typed after the dot, such as "log"';

/** What a postfix entrypoint says about itself: the files, the IDE languages and the templates by key. */
const postfixOptionsSchema = z.object({
  filePatterns: filePatternsSchema,
  /** Ids of the IDE's languages the files have, such as `TEXT`, `JavaScript` or a language of the config. */
  languages: z
    .array(z.string().min(1))
    .min(1, 'languages names the IDE language ids of the files, such as ["TEXT"] for plain text'),
  templates: z
    .record(z.string().regex(/^[A-Za-z_]\w*$/u, KEY_MESSAGE), templateSchema)
    .refine(templates => Object.keys(templates).length > 0, `templates has at least one entry; ${KEY_MESSAGE}`)
});

/** The options of a postfix entrypoint as it writes them. */
export type PostfixOptions = z.input<typeof postfixOptionsSchema>;

/** The host's postfix template provider, which offers the templates of every entrypoint that covers the file. */
export const POSTFIX_PROVIDER_CLASS = hostClass("postfix.HostPostfixTemplateProvider");

/** The key of `intellij-svelte.properties` the host reads the postfix templates from. */
export const POSTFIX_PROPERTY = "postfix";
const EXPORT_NAME = "postfix";

interface PlannedPostfix extends PlannedProvider {
  readonly languages: readonly string[];
  readonly templates: readonly {
    key: string;
    example: string;
    description?: string | undefined;
  }[];
}

/** `<name>.postfix.ts`: postfix completion templates, `expression.key` turned into what `run` returns. */
export const postfixKind = {
  kind: "postfix",
  pattern: /^(?<name>[\w-]+)\.postfix$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: postfixOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { filePatterns, languages, templates } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      languages,
      templates: Object.entries(templates).map(([key, { example, description }]) => ({
        key,
        example,
        description
      }))
    };
  },
  pluginXml: planned => ({
    extensions: [...new Set(planned.flatMap(({ languages }) => languages))].flatMap(language =>
      element({
        name: "codeInsight.template.postfixTemplateProvider",
        attributes: {
          language,
          implementationClass: POSTFIX_PROVIDER_CLASS
        }
      })
    )
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "postfixFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: POSTFIX_PROPERTY,
      planned,
      describe: ({ languages, templates }) => ({
        languages,
        templates
      })
    })
} satisfies EntrypointKindDefinition<typeof postfixOptionsSchema, PlannedPostfix>;
