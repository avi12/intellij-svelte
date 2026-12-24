import { ADDED_BUILT_INS } from "./added.ts";
import type { BuiltIn } from "./built-in.ts";
import { NODE_BUILT_INS } from "./node.ts";

/** Every built-in with a source of its own; the others are what the keys of `features.json` say. */
export const BUILT_INS: readonly BuiltIn[] = [...ADDED_BUILT_INS, ...NODE_BUILT_INS];
