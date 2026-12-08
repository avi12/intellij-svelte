/**
 * The values of `process.platform` the package treats apart; anything else is handled as Linux.
 *
 * @example
 *   const isWindows = process.platform === NodePlatform.WINDOWS;
 */
export const NodePlatform = {
  WINDOWS: "win32",
  MAC: "darwin",
  LINUX: "linux"
} as const;
