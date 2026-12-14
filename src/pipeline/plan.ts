import { z } from "zod";

import type { ResolvedConfig } from "#src/entrypoints/options.js";

import { pluginAliases } from "./bundle/aliases.ts";
import { fedProviderName } from "./kinds/definition.ts";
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

/**
 * The entrypoints a file of a feeding kind adds to the kinds it feeds: `stretch.values.ts` is also the hover, completion
 * and markers provider `stretch-values`, whose options are members of its one export.
 *
 * @param entrypoints - The entrypoints found.
 * @returns The extra entrypoints, none when no kind feeds another.
 */
export function fedEntrypoints(entrypoints: readonly Entrypoint[]) {
  return entrypoints.flatMap(entrypoint => {
    const source = KINDS.find(kind => kind.kind === entrypoint.kind);
    return Object.entries(source?.feeds ?? {}).map(
      ([kind, member]) =>
        ({
          kind,
          name: fedProviderName(entrypoint),
          file: entrypoint.file,
          via: {
            exportName: source?.exportName ?? entrypoint.kind,
            member
          }
        }) satisfies Entrypoint
    );
  });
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
  const every = [...entrypoints, ...fedEntrypoints(entrypoints)];
  const plan: BuildPlan = await Promise.all(
    KINDS.map(kind =>
      kind.plan({
        entrypoints: every.filter(entrypoint => entrypoint.kind === kind.kind),
        config,
        exportsOf
      })
    )
  );
  return plan;
}
