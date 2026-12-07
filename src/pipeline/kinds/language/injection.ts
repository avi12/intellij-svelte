import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { filePatternsSchema, providerProperties } from "#src/pipeline/kinds/language/language-kind.js";
import type { PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import { javaSourceOf } from "#src/pipeline/kinds/navigation/index-pattern.js";

/** The key of `intellij-svelte.properties` the host reads the injections from. */
export const INJECTIONS_PROPERTY = "injections";
/** The host's injector, which runs every injection's pattern in the IDE. */
const INJECTOR_CLASS = hostClass("injection.HostLanguageInjector");
/** The group of a pattern whose text is the other language. */
const CODE_GROUP = "code";

const patternSchema = z.custom<RegExp>(
  value => Object.prototype.toString.call(value) === "[object RegExp]",
  "pattern is a regular expression"
);

/** What an injection entrypoint says: where the other language stands, and which it is. */
const injectionOptionsSchema = z.strictObject({
  into: z.strictObject({
    /** Globs on the file name, such as `*.ts`. */
    filePatterns: filePatternsSchema,
    /** Matched against the file's text; its `code` group, inside a string or comment, is the other language. */
    pattern: patternSchema
  }),
  /** The id of the IDE's language, such as `SQL`, `RegExp` or `JSON`; letter case does not matter. */
  language: z.string().min(1, 'language is the id of an IDE language, such as "RegExp"'),
  /** Text the language reads before each fragment, which the file does not show. */
  prefix: z.string().optional(),
  /** Text the language reads after each fragment. */
  suffix: z.string().optional()
});

/** The options of a language injection as an entrypoint writes them. */
export type InjectionOptions = z.input<typeof injectionOptionsSchema>;

interface PlannedInjection extends PlannedProvider {
  readonly pattern: string;
  readonly language: string;
  readonly prefix: string | undefined;
  readonly suffix: string | undefined;
}

function javaCodePatternOf({ file, pattern }: { file: string; pattern: RegExp }) {
  try {
    if (!pattern.source.includes(`(?<${CODE_GROUP}>`)) {
      throw new Error(`it has no (?<${CODE_GROUP}>...) group to say which text is the other language`);
    }

    return javaSourceOf(pattern);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`${file}: ${String(pattern)} cannot be injected: ${reason}`, { cause: error });
  }
}

/**
 * `<name>.injection.ts`: another language inside the strings of a file (`multiHostInjector`), with its highlighting
 * and completion. The pattern runs in the IDE, with no Node there.
 */
export const injectionKind = {
  kind: "injection",
  pattern: /^(?<name>[\w-]+)\.injection$/u,
  indexFile: "index.ts",
  exportName: "injection",
  optionsSchema: injectionOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { into, language, prefix, suffix } = await readOptions();
    return {
      name,
      file,
      filePatterns: into.filePatterns,
      pattern: javaCodePatternOf({
        file,
        pattern: into.pattern
      }),
      language,
      prefix,
      suffix
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "multiHostInjector",
            attributes: {
              implementation: INJECTOR_CLASS
            }
          })
  }),
  // Nothing of an injection runs in Node
  entryModule: () => ({}),
  hostProperties: planned =>
    providerProperties({
      key: INJECTIONS_PROPERTY,
      planned,
      describe: ({ pattern, language, prefix, suffix }) => ({
        pattern,
        language,
        prefix,
        suffix
      })
    })
} satisfies EntrypointKindDefinition<typeof injectionOptionsSchema, PlannedInjection>;
