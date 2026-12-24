// Type stripping for the production build and the hooks of a config. The one implementation is `web-hot`'s script,
// which ships with the package; this types it.

import { createRequire } from "node:module";

import { z } from "zod";

// The same from `src/vite` and from `dist/vite`
const SHARED = "../../../tooling/crates/web-hot/browser/strip-types.mjs";

const sharedSchema = z.object({
  isRefusedByNode: z.custom<(source: string) => boolean>(value => typeof value === "function"),
  stripTypes: z.custom<(source: string) => string>(value => typeof value === "function")
});
const shared = sharedSchema.parse(createRequire(import.meta.url)(SHARED));

/**
 * Whether Node's own type stripping refuses a source that is right.
 *
 * @param source - TypeScript.
 * @returns `true` for one with a `for (;;)` that may open a resource in its head.
 * @example
 *   isRefusedByNode("for (using file = open(); ; ) {}"); // true
 */
export function isRefusedByNode(source: string) {
  return shared.isRefusedByNode(source);
}

/**
 * A TypeScript module with its types blanked out, every line and column where it was.
 *
 * @param source - TypeScript whose syntax can be erased.
 * @returns JavaScript.
 * @throws {Error} When the source has what cannot be erased, such as an `enum`.
 * @example
 *   stripTypes("let count: number = $state(0);");
 */
export function stripTypes(source: string) {
  return shared.stripTypes(source);
}
