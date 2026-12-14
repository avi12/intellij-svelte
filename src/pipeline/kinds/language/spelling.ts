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
import type { SpellingRanges } from "#src/protocol/areas/language/insight/spelling.js";

type SpellingRun = (document: LanguageDocument) => MaybePromise<SpellingRanges | null | undefined>;

/** What a spelling entrypoint says: the words the spellchecker accepts, and where it looks in the files it covers. */
const spellingOptionsSchema = z
  .object({
    /** Words the spellchecker accepts in every file, as a dictionary of the plugin; case does not matter. */
    words: z.array(z.string().regex(/^\S+$/u, "a word of words has no spaces")).readonly().default([]),
    /** The files `run` is asked about; needed with `run`. */
    filePatterns: filePatternsSchema.optional(),
    /** Where the spellchecker looks in one document: `check` (the whole text when left out) minus `ignore`. */
    run: runSchema<SpellingRun>().optional()
  })
  .refine(
    ({ words, run }) => words.length > 0 || run !== undefined,
    'a spelling entrypoint gives words, run or both: words: ["svelte"]'
  )
  .refine(
    ({ filePatterns, run }) => run === undefined || filePatterns !== undefined,
    'run needs filePatterns, the files it is asked about: filePatterns: ["*.md"]'
  );

/** The options of a spelling entrypoint as it writes them. */
export type SpellingOptions = z.input<typeof spellingOptionsSchema>;

interface PlannedSpelling extends PlannedProvider {
  readonly words: readonly string[];
  readonly hasRun: boolean;
}

/** The host's classes: the activity that puts the strategy first for every language, and the plugin's dictionary. */
const SPELLING_ACTIVITY_CLASS = hostClass("spelling.SpellingStartupActivity");
const DICTIONARY_PROVIDER_CLASS = hostClass("spelling.HostDictionaryProvider");
/** The spellchecker's module, which every IDE has; the host's spelling classes compile against it. */
const SPELLCHECKER_MODULE = "com.intellij.modules.spellchecker";

// The keys of `intellij-svelte.properties` the host reads the providers with a `run`, and the accepted words, from
const SPELLING_PROPERTY = "spelling";
const SPELLING_WORDS_PROPERTY = "spellingWords";
const EXPORT_NAME = "spelling";

function withRun(planned: readonly PlannedSpelling[]) {
  return planned.filter(({ hasRun }) => hasRun);
}

/** `<name>.spelling.ts`: words the spellchecker accepts, and the stretches of a file it checks or leaves alone. */
export const spellingKind = {
  kind: "spelling",
  pattern: /^(?<name>[\w-]+)\.spelling$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: spellingOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { words, filePatterns = [], run } = await readOptions();
    return {
      name,
      file,
      filePatterns,
      words,
      hasRun: run !== undefined
    };
  },
  // Both classes are declared whenever a spelling entrypoint exists, so adding words or a run in `dev` needs no class
  pluginXml: planned =>
    planned.length === 0
      ? {}
      : {
          dependencies: [SPELLCHECKER_MODULE],
          extensions: [
            ...element({
              name: "postStartupActivity",
              attributes: {
                implementation: SPELLING_ACTIVITY_CLASS
              }
            }),
            ...element({
              name: "spellchecker.dictionary.runtimeDictionaryProvider",
              attributes: {
                implementation: DICTIONARY_PROVIDER_CLASS
              }
            })
          ]
        },
  entryModule: planned =>
    providerEntryModule({
      planned: withRun(planned),
      exportName: EXPORT_NAME,
      feature: "spellingFeature"
    }),
  hostProperties(planned) {
    const words = [...new Set(planned.flatMap(provider => provider.words))].toSorted();
    return {
      ...providerProperties({
        key: SPELLING_PROPERTY,
        planned: withRun(planned)
      }),
      ...(words.length === 0 ? {} : { [SPELLING_WORDS_PROPERTY]: JSON.stringify(words) })
    };
  }
} satisfies EntrypointKindDefinition<typeof spellingOptionsSchema, PlannedSpelling>;
