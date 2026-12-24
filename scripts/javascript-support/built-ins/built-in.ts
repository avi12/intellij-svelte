import type { SyntaxFeature } from "#scripts/javascript-support/syntax/feature.ts";

/** Who gives a plugin a built-in, on the oldest Node the framework supports. */
export const Support = {
  /** Node has it. */
  NODE: "node",
  /** Node may lack it: the bundle brings it along when the code names it, and a development run has it. */
  POLYFILL: "polyfill",
  /** Node may lack it, and nothing brings it along. */
  GAP: "gap"
} as const;

/** A finished built-in: a source that uses it, which every path has to run the same. */
export interface BuiltIn extends SyntaxFeature {
  readonly support: (typeof Support)[keyof typeof Support];
  /** The keys of MDN's compatibility data that `web-features` has no feature for yet. */
  readonly keys?: readonly string[];
}
