// The project's `intellij-svelte.config.ts` and what follows from it alone, for every command that reads it.

import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { configSchema, type ResolvedConfig } from "#src/entrypoints/options.js";
import { warnRename } from "#src/migrations/warn.js";
import { CONFIG_FILE } from "#src/pipeline/host/host-contract.js";
import { installPolyfills } from "#src/polyfills/table.js";
import { languageHooks } from "#src/vite/javascript/language-hooks.js";

export const HOST_FOLDER = "host";
// The config is the file's default, as `export default defineConfig(...)`; the named `config` of before is read too
const CURRENT_EXPORT = "default";
const OLD_EXPORT = "config";
const configModuleSchema = z.union([
  z.object({ [CURRENT_EXPORT]: configSchema }),
  z.object({ [OLD_EXPORT]: configSchema })
]);
const packageSchema = z.object({ version: z.string() });

/**
 * The checked config of a plugin folder.
 *
 * @param root - The plugin folder.
 * @returns The config with every default filled in.
 * @example
 *   const config = await loadConfig(process.cwd());
 */
export async function loadConfig(root: string) {
  installPolyfills();
  const file = path.join(root, CONFIG_FILE);
  const hooks = registerHooks(languageHooks());
  const parsed = configModuleSchema.safeParse(await import(pathToFileURL(file).href).finally(() => hooks.deregister()));
  if (!parsed.success) {
    throw new Error(`${file} must \`export default defineConfig(...)\`: ${z.prettifyError(parsed.error)}`);
  }

  if ("default" in parsed.data) {
    return parsed.data.default;
  }

  warnRename({
    file,
    from: "export const config",
    to: "export default"
  });
  return parsed.data.config;
}

/**
 * The version the plugin is built with: the manifest's, else the one of `package.json`.
 *
 * @param options - The plugin folder and its config.
 * @returns The version.
 * @example
 *   const version = pluginVersion({ root, config });
 */
export function pluginVersion({ root, config }: { root: string; config: ResolvedConfig }) {
  return (
    config.manifest.version ??
    packageSchema.parse(JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))).version
  );
}
