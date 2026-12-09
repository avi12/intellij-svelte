import { CpuArchitecture, UserAgentPlatform } from "#src/web-apis/runtime/enums.js";

const PLATFORMS: Partial<Record<NodeJS.Platform, UserAgentPlatform>> = {
  darwin: UserAgentPlatform.MACOS,
  win32: UserAgentPlatform.WINDOWS
};

function lowEntropy() {
  const platform: UserAgentPlatform = PLATFORMS[process.platform] ?? UserAgentPlatform.LINUX;
  return {
    /** No browser, so no brands. */
    brands: [],
    mobile: false,
    platform
  };
}

/**
 * `navigator.userAgentData`: the system and processor the IDE runs on.
 *
 * @example
 *   const { platform } = userAgentData;
 *   const { architecture, bitness } = await userAgentData.getHighEntropyValues(["architecture", "bitness"]);
 */
export const userAgentData = {
  ...lowEntropy(),
  /**
   * The hints a browser asks permission for; `architecture` and `bitness` are the ones answered.
   *
   * @example
   *   const { architecture } = await userAgentData.getHighEntropyValues(["architecture"]);
   */
  async getHighEntropyValues(hints: readonly ("architecture" | "bitness")[]) {
    const isArm = process.arch.startsWith("arm");
    const isWide = process.arch.endsWith("64");
    const architecture: CpuArchitecture = isArm ? CpuArchitecture.ARM : CpuArchitecture.X86;
    return {
      ...lowEntropy(),
      ...(hints.includes("architecture") && {
        architecture
      }),
      ...(hints.includes("bitness") && {
        bitness: isWide ? "64" : "32"
      })
    };
  }
};
