// The Node addon every plugin ships: its current exports, and a hook for the swaps a dev run makes

export { onAddonSwap, runtimeAddon } from "./current.ts";
export type { AddonSwapListener } from "./current.ts";
export { flushSchema } from "./exports.ts";
export type { AddonExports, StyleEngine } from "./exports.ts";
