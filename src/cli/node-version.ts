/** The oldest Node that runs `dev` and `build`: before it, a module hook's own conditions are not listened to. */
export const OLDEST_NODE = "24.5";

/**
 * What is wrong with the Node that runs the command.
 *
 * @param version - Its version, `process.versions.node`.
 * @returns What to do about it, or nothing for one that runs every command.
 * @example
 *   nodeProblem("24.4.1"); // "intellij-svelte needs Node 24.5 or newer, and this is Node 24.4.1: ..."
 */
export function nodeProblem(version: string) {
  const isOld = version.localeCompare(OLDEST_NODE, "en", { numeric: true }) < 0;
  return isOld
    ? `intellij-svelte needs Node ${OLDEST_NODE} or newer, and this is Node ${version}: update it from https://nodejs.org`
    : undefined;
}
