import type { Grammar } from "#src/grammar/schema.js";

import { toolchain } from "./addon.ts";

/**
 * Compiles a grammar into the tables the host lexes and parses with.
 *
 * @param input - The config key to name in a refusal, the checked grammar and the language's brace pairs.
 * @returns The tables as JSON text, which only the host reads.
 * @throws {Error} Naming the token or rule that cannot be compiled, and what to change.
 * @example
 *   const tables = compileGrammar({ key: 'languages ("Toy").grammar', grammar, bracePairs: [["(", ")"]] });
 */
export function compileGrammar(input: {
  key: string;
  grammar: Grammar;
  bracePairs: readonly (readonly [string, string])[];
}) {
  return toolchain().compileGrammar(JSON.stringify(input));
}
