import path from "node:path";

import { z } from "zod";

/** What the config's `vite` says: the narrowest part of the bundler a plugin may need to change. */
export const viteOptionsSchema = z.object({
  resolve: z
    .object({
      /** Import prefixes and where they point: `{ "@": "src" }`; a relative target is read from the project folder. */
      alias: z.record(z.string().min(1), z.string().min(1)).optional()
    })
    .optional()
});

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
    tsconfigPaths: true
  };
}
