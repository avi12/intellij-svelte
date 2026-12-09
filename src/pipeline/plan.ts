import { z } from "zod";

import type { ResolvedConfig } from "#src/entrypoints/options.js";

import { pluginAliases } from "./bundle/aliases.ts";
import type { Entrypoint, KindPlan } from "./kinds/definition.ts";
import { KINDS } from "./kinds/kinds.ts";
import { checkFacetSettings } from "./kinds/project/model/facet.ts";
import { createEntryLoader } from "./load/entry-loader.ts";

const moduleSchema = z.record(z.string(), z.unknown());

/** Everything the build makes the descriptor and the entry module from: what each kind adds, in the order of `KINDS`. */
export type BuildPlan = readonly KindPlan[];

/**
 * Reads what each entrypoint says about itself, by loading it through the
 * bundle's own resolver (aliases, `tsconfig` `paths`, `.ts`, `.svelte`), and checks it.
 *
 * @param options - The project folder, the entrypoints found and the config they belong to.
 * @returns The plan; throws naming the file whose options are wrong.
 */
export async function planBuild({
  root,
  entrypoints,
  config
}: {
  root: string;
  entrypoints: readonly Entrypoint[];
  config: ResolvedConfig;
}) {
  const loader = await createEntryLoader({
    root,
    alias: pluginAliases(config)
  });
  async function exportsOf(file: string) {
    return moduleSchema.parse(await loader.load(file));
  }

  try {
    return await readPlan({
      entrypoints,
      config,
      exportsOf
    });
  } finally {
    await loader.close();
  }
}

async function readPlan({
  entrypoints,
  config,
  exportsOf
}: {
  entrypoints: readonly Entrypoint[];
  config: ResolvedConfig;
  exportsOf: (file: string) => Promise<Record<string, unknown>>;
}) {
  await checkFacetSettings({
    entrypoints,
    exportsOf
  });
  const plan: BuildPlan = await Promise.all(
    KINDS.map(kind =>
      kind.plan({
        entrypoints: entrypoints.filter(entrypoint => entrypoint.kind === kind.kind),
        config,
        exportsOf
      })
    )
  );
  return plan;
}
