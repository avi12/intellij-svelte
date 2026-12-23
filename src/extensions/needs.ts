import { Capability } from "#src/protocol/names/capability.js";

/**
 * What an extension can say it `needs`, so that the IDE leaves it out where the project lacks it: the capabilities the
 * IDE itself asks an extension about. One it never asks about has no place here, as nothing would leave anything out.
 * The generator reads the same names (`Need` in `tooling/crates/toolchain/src/extensions/plan/awareness.rs`).
 */
export const EXTENSION_NEEDS = [Capability.INDEX] as const;

/** One of the capabilities an extension can say it `needs`. */
export type ExtensionNeed = (typeof EXTENSION_NEEDS)[number];
