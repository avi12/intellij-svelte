import { z } from "zod";

import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass } from "#src/pipeline/host/host-contract.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { providerEntryModule, providerProperties, runSchema } from "#src/pipeline/kinds/language/language-kind.js";
import type { MaybePromise, PlannedProvider } from "#src/pipeline/kinds/language/language-kind.js";

/** A link inside a printed line: `start` and `end` within it, and what a click opens or does. */
export interface TerminalLink {
  readonly start: number;
  readonly end: number;
  readonly url?: string | undefined;
  readonly path?: string | undefined;
  /** From zero, like `column`. */
  readonly line?: number | undefined;
  readonly column?: number | undefined;
  onClick?(): MaybePromise<void>;
}

type ConsoleLinksRun = (line: string) => MaybePromise<readonly TerminalLink[] | null | undefined>;

const consoleLinksOptionsSchema = z.object({
  /** Only lines holding one of these are asked about, which keeps a noisy build fast; every line when left out. */
  contains: z.array(z.string().min(1)).min(1).optional(),
  run: runSchema<ConsoleLinksRun>()
});

/** The options of a console links provider as an entrypoint writes them. */
export type TerminalLinksOptions = z.input<typeof consoleLinksOptionsSchema>;

interface PlannedConsoleLinks extends PlannedProvider {
  readonly contains: readonly string[];
}

/** The host's filter provider, which every console of the project gets. */
const CONSOLE_FILTER_CLASS = hostClass("run.console.HostConsoleFilterProvider");

/** The key of `intellij-svelte.properties` the host reads the console link providers from. */
const CONSOLE_LINKS_PROPERTY = "consoleLinks";
const EXPORT_NAME = "consoleLinks";

/** `<name>.terminal-links.ts`: clickable links in the output of run and build consoles. */
export const consoleLinksKind = {
  kind: "terminal-links",
  pattern: /^(?<name>[\w-]+)\.terminal-links$/u,
  indexFile: "index.ts",
  exportName: EXPORT_NAME,
  optionsSchema: consoleLinksOptionsSchema,
  async plan({ entrypoint: { name, file }, readOptions }) {
    const { contains = [] } = await readOptions();
    return {
      name,
      file,
      filePatterns: [],
      contains
    };
  },
  pluginXml: planned => ({
    extensions:
      planned.length === 0
        ? []
        : element({
            name: "consoleFilterProvider",
            attributes: {
              implementation: CONSOLE_FILTER_CLASS
            }
          })
  }),
  entryModule: planned =>
    providerEntryModule({
      planned,
      exportName: EXPORT_NAME,
      feature: "consoleLinksFeature"
    }),
  hostProperties: planned =>
    providerProperties({
      key: CONSOLE_LINKS_PROPERTY,
      planned,
      describe: ({ contains }) => ({ contains })
    })
} satisfies EntrypointKindDefinition<typeof consoleLinksOptionsSchema, PlannedConsoleLinks>;
