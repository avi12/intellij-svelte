// Names of the addons' files: the shipped `.node` of each platform and the library cargo builds

import { NodePlatform } from "#src/lib/node-platform.js";

/**
 * The package's Node addons: the cargo package of each, the environment variable that names one built elsewhere and what
 * it is, for the messages. The runtime addon ships in every plugin and the devices and GPU addons only in one that imports them;
 * the toolchain addon is what the build itself runs.
 */
export const Addon = {
  RUNTIME: {
    name: "runtime-addon",
    variable: "INTELLIJ_SVELTE_ADDON",
    what: "the plugin's Node addon"
  },
  DEVICES: {
    name: "devices-addon",
    variable: "INTELLIJ_SVELTE_DEVICES",
    what: "the devices' Node addon"
  },
  GPU: {
    name: "gpu-addon",
    variable: "INTELLIJ_SVELTE_GPU",
    what: "WebGPU's Node addon"
  },
  TOOLCHAIN: {
    name: "toolchain-addon",
    variable: "INTELLIJ_SVELTE_TOOLCHAIN",
    what: "the build's Node addon"
  }
} as const;

/** One of the package's addons. */
export type AddonDescription = (typeof Addon)[keyof typeof Addon];

/** The folder beside the bundle that holds the shipped addon files. */
export const ADDON_DIRECTORY = "native";

/** The folder of the package's `native/` that holds the addons CI built for every target, named as they ship. */
export const PREBUILT_DIRECTORY = "native/prebuilt";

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
 * The running platform as a target of {@link ADDON_TARGETS} names it.
 *
 * @example
 *   const target = hostTarget(); // "win32-x64"
 */
export function hostTarget({ platform = process.platform, arch = process.arch }: AddonPlatform = {}) {
  return `${platform}-${arch}`;
}

/**
 * An addon's shipped file name for a platform: the runtime addon on the running one by default.
 *
 * @returns Such as `runtime-addon.win32-x64.node`.
 * @example
 *   const file = path.join(directory, addonFileName());
 */
export function addonFileName({
  addon = Addon.RUNTIME,
  ...platform
}: AddonPlatform & { addon?: AddonDescription } = {}) {
  return addonTargetFileName({
    addon,
    target: hostTarget(platform)
  });
}

/**
 * An addon's shipped file name for a target such as `linux-arm64`.
 *
 * @example
 *   const names = ADDON_TARGETS.map(target => addonTargetFileName({ target }));
 */
export function addonTargetFileName({ addon = Addon.RUNTIME, target }: { addon?: AddonDescription; target: string }) {
  return `${addon.name}.${target}.node`;
}

/**
 * The file `cargo build` writes for an addon on a platform: the runtime addon on the running one by default.
 *
 * @returns Such as `runtime_addon.dll` or `libruntime_addon.so`.
 * @example
 *   const built = path.join(workspace, "target", "release", cargoArtifactName());
 */
export function cargoArtifactName({
  platform = process.platform,
  addon = Addon.RUNTIME
}: AddonPlatform & {
  addon?: { name: string };
} = {}) {
  const stem = addon.name.replaceAll("-", "_");
  if (platform === NodePlatform.WINDOWS) {
    return `${stem}.dll`;
  }

  return platform === NodePlatform.MAC ? `lib${stem}.dylib` : `lib${stem}.so`;
}

/**
 * A program's file name on a platform, the running one by default.
 *
 * @example
 *   const file = executableName({ name: "svelte-hot" }); // "svelte-hot.exe" on Windows
 */
export function executableName({ name, platform = process.platform }: { name: string; platform?: string }) {
  return platform === NodePlatform.WINDOWS ? `${name}.exe` : name;
}
