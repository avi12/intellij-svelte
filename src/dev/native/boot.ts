// What a development run's entry imports. Node keeps a module as it was first loaded, and the dev host's own imports
// reach Svelte's runtime, so the hooks that read that runtime with the package's edits (`vite/runtime-patch.ts`) are
// registered before anything of the host is loaded. Loaded unedited, a constant shown on its own, such as the text of
// a `<Button>`, is never drawn again after an edit.

import { registerHooks } from "node:module";

import { svelteHooks } from "#src/vite/loader.js";
import { SVELTE_ROOT_ENV } from "#src/vite/svelte/svelte-resolve.js";

import type { startDevelopmentServer as start } from "./host.ts";

/**
 * Registers the hooks that read Svelte as a development run needs it. Call it before the host is loaded.
 *
 * @param root - The plugin's folder, whose Svelte the framework runs on too: a linked framework has a copy of its own,
 *   and two runtimes fail on the first `$effect`.
 * @example
 *   readSvelteForDevelopment("C:/my-plugin");
 *   await import("./host.js");
 */
export function readSvelteForDevelopment(root?: string) {
  if (root !== undefined) {
    process.env[SVELTE_ROOT_ENV] ??= root;
  }

  registerHooks(svelteHooks());
}

/**
 * Starts the development host, with Svelte's runtime read as a development run needs it.
 *
 * @param options - What the host starts with.
 * @example
 *   await startDevelopmentServer(options);
 */
export async function startDevelopmentServer(options: Parameters<typeof start>[0]) {
  readSvelteForDevelopment(options.root);
  const host = await import("./host.js");
  return host.startDevelopmentServer(options);
}
