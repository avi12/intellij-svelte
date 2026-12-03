import path from "node:path";

import { z } from "zod";

/** Refuses an option that would shape the build but not `dev`, whose server reads no Vite config. */
function unsupportedOptions(issue: { code?: string | undefined; keys?: string[] }) {
  return issue.code === "unrecognized_keys"
    ? `${issue.keys?.join(", ")}: only vite.resolve.alias is supported, since dev runs on svelte-hot; remove it`
    : undefined;
}

/** What the config's `vite` says: the narrowest part of the bundler a plugin may need to change. */
export const viteOptionsSchema = z.strictObject(
  {
    resolve: z
      .strictObject(
        {
          /** Import prefixes and where they point: `{ "@": "src" }`; a relative target is read from the project folder. */
          alias: z.record(z.string().min(1), z.string().min(1)).optional()
        },
        { error: unsupportedOptions }
      )
      .optional()
  },
  { error: unsupportedOptions }
);

/** The prefix of an import read from the project folder, as in `@/utils/ids.ts`. */
const ROOT_ALIAS = "@";

/**
 * The aliases a project's imports resolve with: `@/` for the project folder, unless `rootAlias` is off, and the
 * config's own, which win.
 *
 * @param options - What the config says.
 * @returns Each prefix with its target, relative to the project folder.
 * @example
 *   const alias = pluginAliases(config);
 */
export function pluginAliases({
  rootAlias: hasRootAlias,
  vite
}: {
  rootAlias: boolean;
  vite?: z.infer<typeof viteOptionsSchema> | undefined;
}) {
  const alias: Record<string, string> = {
    ...(hasRootAlias && {
      [ROOT_ALIAS]: "."
    }),
    ...vite?.resolve?.alias
  };
  return alias;
}

/**
 * The bundler's `resolve` options for a project: the config's aliases (relative targets made absolute) and the
 * project's own `tsconfig` `paths`, which are honoured with nothing to configure.
 *
 * @param options - The project folder and the aliases of the config.
 * @returns The `resolve` option of Vite.
 */
export function bundlerResolve({ root, alias = {} }: { root: string; alias?: Readonly<Record<string, string>> }) {
  return {
    alias: Object.fromEntries(
      Object.entries(alias).map(([find, target]) => [
        find,
        path.isAbsolute(target) ? target : path.resolve(root, target)
      ])
    ),
    tsconfigPaths: true,
    // The framework and the plugin must share one Svelte runtime: two copies fail on the first `$effect`
    dedupe: ["svelte"]
  };
}
