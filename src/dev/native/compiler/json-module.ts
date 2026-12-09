import { z } from "zod";

import { namedExportLines } from "#src/lib/named-exports.js";

const objectSchema = z.record(z.string(), z.unknown());

/**
 * The module a JSON file's import runs: its value as the default export, and a named export per key that can be one.
 *
 * @param source - The file's text.
 * @returns ESM JavaScript.
 * @throws {Error} When the text is not JSON.
 * @example
 *   jsonModule('{ "title": "a" }');
 */
export function jsonModule(source: string) {
  const value: unknown = JSON.parse(source);
  const object = objectSchema.safeParse(value);
  return [
    `const data = ${JSON.stringify(value)};`,
    "export default data;",
    ...namedExportLines({
      holder: "data",
      keys: object.success ? Object.keys(object.data) : []
    })
  ].join("\n");
}
