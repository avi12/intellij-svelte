import path from "node:path";

/**
 * What a development run starts the sandbox IDE with: the project it opens to try the plugin on, which is the one
 * `--open` names, else the plugin's own folder.
 *
 * @example
 * devIdeArguments({ root: "plugin", open: "../app" }); // the absolute path of ../app
 */
export function devIdeArguments({ root, open }: { root: string; open?: string | undefined }) {
  return [path.resolve(open ?? root)];
}
