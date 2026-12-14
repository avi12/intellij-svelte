/**
 * The folders a walk of a project never enters: dependencies, build output, version control and tool state. One
 * table for every walk of the framework (picture completion, "convert all files" commands, framework detection).
 *
 * @example
 *   import { SKIPPED_FOLDERS } from "intellij-svelte/ide";
 *   SKIPPED_FOLDERS.has("node_modules"); // true
 */
export const SKIPPED_FOLDERS: ReadonlySet<string> = new Set([
  "node_modules",
  ".git",
  ".hg",
  ".svn",
  "dist",
  "build",
  "out",
  "target",
  "coverage",
  ".gradle",
  ".idea",
  ".vscode-test",
  ".svelte-kit",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  ".parcel-cache",
  ".verify",
  ".winapp",
  ".intellij-svelte"
]);

/**
 * The most files a walk returns when the caller names no `limit`: enough for a completion list, small enough that a
 * monorepo never stalls one.
 *
 * @example
 *   import { FILE_LIMIT, findProjectFiles } from "intellij-svelte/ide";
 *   const files = await findProjectFiles({ roots: root, extensions: ["svelte"], limit: FILE_LIMIT * 2 });
 */
export const FILE_LIMIT = 500;
