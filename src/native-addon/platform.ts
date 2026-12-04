// Names of the addon's files: the shipped `.node` of each platform and the library cargo builds

/** The addon's cargo package. */
export const ADDON_PACKAGE = "runtime-addon";

/** The folder beside the bundle that holds the shipped addon files. */
export const ADDON_DIRECTORY = "native";

/** The environment variable that names an addon built elsewhere, used instead of the package's own build. */
export const ADDON_ENV = "INTELLIJ_SVELTE_ADDON";

/** The platforms and architectures an addon is shipped for, which CI builds. */
export const ADDON_TARGETS = [
  "win32-x64",
  "win32-arm64",
  "darwin-x64",
  "darwin-arm64",
  "linux-x64",
  "linux-arm64"
] as const;

/** Where the addon runs, `process` by default. */
export interface AddonPlatform {
  platform?: NodeJS.Platform;
  arch?: NodeJS.Architecture;
}

/**
 * The shipped addon's file name for a platform, the running one by default.
 *
 * @returns Such as `runtime-addon.win32-x64.node`.
 * @example
 *   const file = path.join(directory, addonFileName());
 */
export function addonFileName({ platform = process.platform, arch = process.arch }: AddonPlatform = {}) {
  return addonTargetFileName(`${platform}-${arch}`);
}

/**
 * The shipped addon's file name for a target such as `linux-arm64`.
 *
 * @example
 *   const names = ADDON_TARGETS.map(addonTargetFileName);
 */
export function addonTargetFileName(target: string) {
  return `${ADDON_PACKAGE}.${target}.node`;
}

/**
 * The file `cargo build` writes for the addon on a platform, the running one by default.
 *
 * @returns Such as `runtime_addon.dll` or `libruntime_addon.so`.
 * @example
 *   const built = path.join(workspace, "target", "release", cargoArtifactName());
 */
export function cargoArtifactName({ platform = process.platform }: AddonPlatform = {}) {
  const stem = ADDON_PACKAGE.replaceAll("-", "_");
  if (platform === "win32") {
    return `${stem}.dll`;
  }

  return platform === "darwin" ? `lib${stem}.dylib` : `lib${stem}.so`;
}
