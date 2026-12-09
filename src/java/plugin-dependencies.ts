/** Prefixes of ids that name a module of the platform, which the compile classpath already has. */
const MODULE_PREFIXES = ["com.intellij.modules.", "intellij."];

/**
 * The plugins a build compiles against and a development run installs, from `declarative.depends`: bundled and
 * Marketplace ones alike, as `id` or `id:version`.
 *
 * @example
 * pluginDependencies([{ plugin: "Pythonid", version: "263.1" }]); // ["Pythonid:263.1"]
 *
 * @param depends - The checked dependencies.
 * @returns One entry per plugin.
 */
export function pluginDependencies(
  depends: readonly {
    plugin: string;
    version?: string | undefined;
  }[]
) {
  return depends
    .filter(({ plugin }) => !MODULE_PREFIXES.some(prefix => plugin.startsWith(prefix)))
    .map(({ plugin, version }) => (version === undefined ? plugin : `${plugin}:${version}`));
}
