// The project's Svelte config and preprocessors, for the dev compiler and the production build. The one
// implementation is `web-hot`'s script, which ships with the package; this types it.

import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { errorMessage } from "#src/lib/errors.js";

// The same from `src/vite` and from `dist/vite`
const SHARED = path.join(import.meta.dirname, "../../../tooling/crates/web-hot/browser/svelte-settings.mjs");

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
  processSync(job: { id: string; source: string }): unknown;
}

const sharedSchema = z.object({
  createSvelteSettings: z.custom<(project: { root: string }) => Settings>(value => typeof value === "function")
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

function preprocessedOf(answer: unknown) {
  const { error, code, map, compilerOptions = {}, inputs } = processedSchema.parse(answer);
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
}

function settingsOf({ shared, root }: { shared: unknown; root: string }) {
  const settings = sharedSchema.parse(shared).createSvelteSettings({
    root
  });

  function failed(error: unknown) {
    return {
      error: errorMessage(error),
      inputs: settings.configCandidates()
    } satisfies Preprocessed;
  }

  return {
    hasConfig: () => settings.hasConfig(),
    configCandidates: () => settings.configCandidates(),
    async preprocess(component: { id: string; source: string }) {
      try {
        return preprocessedOf(await settings.process(component));
      } catch (error) {
        return failed(error);
      }
    },
    preprocessSync(component: { id: string; source: string }) {
      try {
        return preprocessedOf(settings.processSync(component));
      } catch (error) {
        return failed(error);
      }
    }
  };
}

/**
 * The Svelte settings of a project, read again whenever the config or a module it imports changes. Functions among
 * its `compilerOptions` run where the config was read, and can be called from here.
 *
 * @param root - The project folder, which holds `svelte.config.*`.
 * @returns Whether there is a config, the files that would make one, and `preprocess`, which runs its preprocessors.
 * @example
 *   const settings = await loadSvelteSettings(root);
 *   const processed = settings.hasConfig() ? await settings.preprocess({ id, source }) : undefined;
 */
export async function loadSvelteSettings(root: string) {
  const shared: unknown = await import(pathToFileURL(SHARED).href);
  return settingsOf({
    shared,
    root
  });
}

/**
 * As `loadSvelteSettings`, for a caller that cannot wait, such as a module hook of `node:module`.
 *
 * @param root - The project folder, which holds `svelte.config.*`.
 * @returns The settings, whose `preprocessSync` blocks until the preprocessors are done.
 * @example
 *   const processed = loadSvelteSettingsSync(root).preprocessSync({ id, source });
 */
export function loadSvelteSettingsSync(root: string) {
  const shared: unknown = createRequire(import.meta.url)(SHARED);
  return settingsOf({
    shared,
    root
  });
}

/** The settings once loaded. */
export type SvelteSettings = Awaited<ReturnType<typeof loadSvelteSettings>>;
