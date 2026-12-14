import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule, providerProperties } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";
import type { RunAnythingSuggestion } from "#src/protocol/areas/execution/run-anything.js";

type Suggest = (text: string) => MaybePromise<readonly RunAnythingSuggestion[] | null | undefined>;

type Run = (command: string) => MaybePromise<void>;

const runAnythingOptionsSchema = z.strictObject({
  /** The heading of its commands in the list; the plugin's name by default. */
  title: z.string().min(1).optional(),
  /** The word typed first, as `npm` or `docker`: what follows it is this provider's. The entrypoint's name by default. */
  prefix: z.string().regex(/^\S+$/u, 'a prefix is one word with no spaces, such as "deploy"').optional(),
  /** The commands to offer for what follows the prefix; none when left out. */
  suggest: z
    .custom<Suggest>(
      value => typeof value === "function",
      'suggest is a function: suggest(text) { return [{ command: "staging" }] }'
    )
    .optional(),
  /** Runs the picked or typed command (the text after the prefix); the IDE does not wait for it. */
  run: z.custom<Run>(value => typeof value === "function", "run is a function: run(command) { ... }")
});

/** The options of a Run Anything entrypoint as it writes them. */
export type RunAnythingOptions = z.input<typeof runAnythingOptionsSchema>;

interface PlannedRunAnything extends PlannedProvider {
  readonly prefix: string;
  readonly title: string;
  readonly canSuggest: boolean;
}

/** The host's one Run Anything provider, which serves every entrypoint by its prefix. */
const RUN_ANYTHING_CLASS = hostClass("run.anything.HostRunAnythingProvider");

/** The key of `intellij-svelte.properties` the host reads the Run Anything providers from. */
export const RUN_ANYTHING_PROPERTY = "runAnything";
const EXPORT_NAME = "runAnything";

/** `<name>.run-anything.ts`: commands typed in Run Anything (Ctrl twice) after a prefix (`runAnything.executionProvider`). */
export const runAnythingKind = {
  kind: "run-anything",
  pattern: /^(?<name>[\w-]+)\.run-anything$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: runAnythingOptionsSchema,
  async plan({ entrypoint: { name, file }, config, readOptions }) {
    const { prefix = name, title = config.manifest.name, suggest } = await readOptions();
    return {
      name,
      file,
      filePatterns: [],
      prefix,
      title,
      canSuggest: suggest !== undefined
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "runAnything.executionProvider",
            attributes: {
              implementation: RUN_ANYTHING_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "runAnythingFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: RUN_ANYTHING_PROPERTY,
      planned,
      describe: ({ prefix, title, canSuggest }) => ({
        prefix,
        title,
        canSuggest
      })
    })
} satisfies EntrypointKindDefinition<typeof runAnythingOptionsSchema, PlannedRunAnything>;
