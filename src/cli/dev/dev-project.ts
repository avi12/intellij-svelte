import path from "node:path";

/** Where a development run puts the plugin: the developer's own IDE, or a sandbox IDE of its own. */
export const DevTargetKind = {
  ATTACHED: "attached",
  SANDBOX: "sandbox"
} as const;

/**
 * Where `dev` runs the plugin: the plugins folder `--attach` names, else that of the developer's own IDE, and a sandbox
 * IDE only with `--sandbox`.
 *
 * @param options - The flags, and what finds the own IDE's plugins folder.
 * @throws {Error} For flags that exclude each other, or `--open` without a sandbox to open the project in.
 * @example
 *   const target = devTarget({ isSandbox: false, findPluginsFolder: () => userPluginsFolder({ ideHome }) });
 */
export function devTarget({
  attach,
  isSandbox,
  open,
  findPluginsFolder
}: {
  attach?: string | undefined;
  isSandbox: boolean;
  open?: string | undefined;
  findPluginsFolder: () => string;
}) {
  if (isSandbox && attach !== undefined) {
    throw new Error("--sandbox and --attach exclude each other: pass the one you mean");
  }

  if (isSandbox) {
    return {
      kind: DevTargetKind.SANDBOX
    };
  }

  if (open !== undefined) {
    throw new Error("--open picks the project of a sandbox IDE: add --sandbox, or open the project in your own IDE");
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
