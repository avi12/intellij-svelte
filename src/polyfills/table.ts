import path from "node:path";

import { installBase64 } from "./base64.ts";
import { installGetOrInsert } from "./get-or-insert.ts";
import { installIteratorChunking } from "./iterators/chunking.ts";
import { installIteratorConcat } from "./iterators/concat.ts";
import { installIteratorSearch } from "./iterators/search.ts";
import { installIteratorZip } from "./iterators/zip.ts";
import { installSumPrecise } from "./sum-precise.ts";

// The same from `src/polyfills` and from `dist/polyfills`
const EXTENSION = path.extname(import.meta.filename);

/** A part of the finished language that a Node the framework supports may lack. */
interface Polyfill {
  /** The module that adds it, and its export that does. */
  readonly file: string;
  readonly name: string;
  readonly install: () => void;
  /** What a source says when it may use it: a method is known by its name alone, so another class's counts too. */
  readonly use: RegExp;
}

function fileOf(module: string) {
  return path.join(import.meta.dirname, `${module}${EXTENSION}`);
}

/**
 * Every part, with what code that needs it says.
 *
 * @example
 *   const needed = polyfills().filter(({ use }) => use.test(code));
 */
export function polyfills() {
  const table: readonly Polyfill[] = [
    {
      file: fileOf("get-or-insert"),
      name: installGetOrInsert.name,
      install: installGetOrInsert,
      use: /\bgetOrInsert(?:Computed)?\b/u
    },
    {
      file: fileOf("base64"),
      name: installBase64.name,
      install: installBase64,
      use: /\b(?:toBase64|fromBase64|setFromBase64|toHex|fromHex|setFromHex)\b/u
    },
    {
      file: fileOf("sum-precise"),
      name: installSumPrecise.name,
      install: installSumPrecise,
      use: /\bsumPrecise\b/u
    },
    {
      file: fileOf("iterators/concat"),
      name: installIteratorConcat.name,
      install: installIteratorConcat,
      use: /\bIterator\s*\??\.\s*concat\b/u
    },
    {
      file: fileOf("iterators/zip"),
      name: installIteratorZip.name,
      install: installIteratorZip,
      use: /\bzip(?:Keyed)?\b/u
    },
    {
      file: fileOf("iterators/chunking"),
      name: installIteratorChunking.name,
      install: installIteratorChunking,
      use: /\.\s*(?:chunks|windows)\b/u
    },
    {
      file: fileOf("iterators/search"),
      name: installIteratorSearch.name,
      install: installIteratorSearch,
      use: /\.\s*(?:includes|join)\b/u
    }
  ];
  return table;
}

/**
 * Adds every finished method of the language that the running Node lacks, for code that no bundle was made of: a
 * development run, the entrypoints a build reads and a test.
 *
 * @example
 *   installPolyfills();
 */
export function installPolyfills() {
  for (const { install } of polyfills()) {
    install();
  }
}
