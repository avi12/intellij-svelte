const IDENTIFIER = /^[A-Za-z_$][\w$]*$/u;
const RESERVED_NAMES: ReadonlySet<string> = new Set(["default", "__esModule"]);

/**
 * The lines of a generated module that export a value's properties by name, for each key a name can spell.
 *
 * @param options - The expression that holds the value, and its keys.
 * @returns One declaration and export per key.
 * @example
 *   namedExportLines({ holder: "data", keys: ["title"] });
 */
export function namedExportLines({ holder, keys }: { holder: string; keys: readonly string[] }) {
  return keys
    .filter(key => IDENTIFIER.test(key) && !RESERVED_NAMES.has(key))
    .map((key, index) => `const named${index} = ${holder}.${key};\nexport { named${index} as ${key} };`);
}
