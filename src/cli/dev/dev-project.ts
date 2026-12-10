import path from "node:path";

/** Where a development run puts the plugin: the developer's own IDE, or a sandbox IDE of its own. */
export const DevTargetKind = {
  ATTACHED: "attached",
  SANDBOX: "sandbox"
} as const;

/**
 * Where `dev` runs the plugin: the plugins folder `--attach` names, else that of the developer's own IDE, and a sandbox
 * IDE only with `--sandbox`. Flags that exclude each other never get here: `intellij-dev` refuses them.
 *
 * @param options - The flags, and what finds the own IDE's plugins folder.
 * @example
 *   const target = devTarget({ isSandbox: false, findPluginsFolder: () => userPluginsFolder({ ideHome }) });
 */
export function devTarget({
  attach,
  isSandbox,
  findPluginsFolder
}: {
  attach?: string | undefined;
  isSandbox: boolean;
  findPluginsFolder: () => string;
}) {
  if (isSandbox) {
    return {
      kind: DevTargetKind.SANDBOX
    };
  }

  return {
    kind: DevTargetKind.ATTACHED,
    pluginsFolder: attach ?? findPluginsFolder()
  };
}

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
