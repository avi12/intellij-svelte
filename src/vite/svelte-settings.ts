// The project's Svelte config and preprocessors, for the dev compiler and the production build. The one
// implementation is `web-hot`'s script, which ships with the package; this types it.

import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { errorMessage } from "#src/lib/errors.js";

// The same from `src/vite` and from `dist/vite`
const SHARED = path.join(import.meta.dirname, "../../tooling/crates/web-hot/browser/svelte-settings.mjs");

const processedSchema = z.object({
  code: z.string().optional(),
  map: z.looseObject({ mappings: z.string() }).optional(),
  compilerOptions: z.record(z.string(), z.unknown()).optional(),
  error: z.string().optional(),
  inputs: z.array(z.string())
});

interface Settings {
  hasConfig(): boolean;
  configCandidates(): string[];
  process(job: { id: string; source: string }): Promise<unknown>;
}

const sharedSchema = z.object({
  createSvelteSettings: z.custom<(root: string) => Settings>(value => typeof value === "function")
});

/** A preprocessed component, or why there is none; `inputs` are the other files either was made from. */
export type Preprocessed = {
  inputs: string[];
} & (
  | {
      code: string;
      map?: { mappings: string } | undefined;
      compilerOptions: Record<string, unknown>;
    }
  | { error: string }
);

/**
 * The Svelte settings of a project, read again whenever the config or a module it imports changes.
 *
 * @param root - The project folder, which holds `svelte.config.*`.
 * @returns Whether there is a config, the files that would make one, and `preprocess`, which runs its preprocessors.
 * @example
 *   const settings = await loadSvelteSettings(root);
 *   const processed = settings.hasConfig() ? await settings.preprocess({ id, source }) : undefined;
 */
export async function loadSvelteSettings(root: string) {
  const loaded: unknown = await import(pathToFileURL(SHARED).href);
  const settings = sharedSchema.parse(loaded).createSvelteSettings(root);
  return {
    hasConfig: () => settings.hasConfig(),
    configCandidates: () => settings.configCandidates(),
    async preprocess(component: { id: string; source: string }) {
      try {
        const {
          error,
          code,
          map,
          compilerOptions = {},
          inputs
        } = processedSchema.parse(await settings.process(component));
        if (code === undefined) {
          return {
            error: error ?? "the preprocessors returned no code",
            inputs
          } satisfies Preprocessed;
        }

        return {
          code,
          map,
          compilerOptions,
          inputs
        } satisfies Preprocessed;
      } catch (error) {
        return {
          error: errorMessage(error),
          inputs: settings.configCandidates()
        } satisfies Preprocessed;
      }
    }
  };
}

/** The settings once loaded. */
export type SvelteSettings = Awaited<ReturnType<typeof loadSvelteSettings>>;
