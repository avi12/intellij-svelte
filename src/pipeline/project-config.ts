// The project's `intellij-svelte.config.ts` and what follows from it alone, for every command that reads it.

import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { configSchema, type ResolvedConfig } from "#src/entrypoints/options.js";

export const CONFIG_FILE = "intellij-svelte.config.ts";
/** The folder of the generated host project, inside `outDir`. */
export const HOST_FOLDER = "host";
const CONFIG_EXPORT = "config";
const configModuleSchema = z.object({ [CONFIG_EXPORT]: configSchema });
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
  const file = path.join(root, CONFIG_FILE);
  const parsed = configModuleSchema.safeParse(await import(pathToFileURL(file).href));
  if (!parsed.success) {
    throw new Error(`${file} must export \`${CONFIG_EXPORT}\`: ${z.prettifyError(parsed.error)}`);
  }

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
