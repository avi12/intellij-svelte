// The types of install-binaries.mjs, for the TypeScript that imports it.

/** The variables that redirect the download. */
export declare const BinaryVariable: {
  readonly MIRROR: "INTELLIJ_SVELTE_BINARY_MIRROR";
  readonly DIRECTORY: "INTELLIJ_SVELTE_BINARIES_DIR";
  readonly TARGET: "INTELLIJ_SVELTE_TARGET";
};

/** The release target of a machine, such as `linux-x64`. */
export declare function selectTarget(machine: {
  platform: string;
  arch: string;
  isMusl?: boolean;
  targets: string[];
}): string;

/** The regular files of a gzipped tar archive, by name. */
export declare function untar(archive: Buffer): Map<string, Buffer>;

/** The folder that holds a target's binaries: the package's `bin/<target>/` if writable, else one in the home folder. */
export declare function binariesDirectory(where: {
  packageDirectory: string;
  version: string;
  target: string;
  home?: string;
}): string;

/** Installs the binaries of this machine's target into its binariesDirectory, unless they are there already. */
export declare function installBinaries(options?: {
  packageDirectory?: string;
  env?: NodeJS.ProcessEnv;
  platform?: string;
  arch?: string;
  isMusl?: boolean;
  home?: string;
  target?: string;
  log?: (line: string) => void;
}): Promise<
  | {
      target: string;
      directory: string;
      isInstalled: boolean;
    }
  | undefined
>;

/** The targets a `--target` list names: comma lists and `all` expand, an unknown one throws naming the valid ones. */
export declare function parseTargets(request: { values: string[]; targets: string[] }): string[];
