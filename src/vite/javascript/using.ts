import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import type { AST } from "svelte/compiler";
import { z } from "zod";

// `using` and `await using` in what Svelte compiles. Svelte has its parser, acorn, read every script as ECMAScript 2025,
// which had neither, so a component or a rune module that holds one does not compile. Acorn asks the version it reads as
// in one method alone, and what it makes of a declaration is what Svelte prints again: raising the version there is all
// it takes, in the one copy of acorn that Svelte itself imports.

const PARSER = "acorn";
/** The version Svelte asks for, and the one that has explicit resource management. */
const EcmaVersion = {
  SVELTE: 16,
  RESOURCES: 17
} as const;
/** Set on a parser that reads `using`, whichever copy of this module made it so. */
const IS_READING = Symbol.for("intellij-svelte.reads-using");
/** What `web-hot` shares with the build, the same from `src/vite` and from `dist/vite`. */
const SHARED = "../../../tooling/crates/web-hot/browser/svelte-syntax.mjs";

interface Reading {
  options: { ecmaVersion: number };
}

interface ParserPrototype {
  isUsingKeyword?: (this: Reading, ...given: unknown[]) => boolean;
  [IS_READING]?: boolean;
}

const sharedSchema = z.object({
  earlyDisposal: z.custom<(options: { root: Pick<AST.Root, "instance">; source: string }) => string | undefined>(
    value => typeof value === "function"
  )
});
const shared = sharedSchema.parse(createRequire(import.meta.url)(SHARED));

/** The compilers that read `using`, by the file each was asked for with. */
const reading = new Set<string>();

const manifestSchema = z.object({ module: z.string() });
const parserSchema = z.object({
  Parser: z.custom<{ prototype: ParserPrototype }>(value => typeof value === "function")
});

/**
 * Has a Svelte compiler read `using` and `await using`, in components and in rune modules.
 *
 * @param compilerFile - The compiler's file or its `file:` URL, whose own acorn is changed.
 * @throws {Error} When that Svelte has no acorn that can read them, naming what was found.
 * @example
 *   readUsing(import.meta.resolve("svelte/compiler"));
 */
export function readUsing(compilerFile: string) {
  if (reading.has(compilerFile)) {
    return;
  }

  const require = createRequire(compilerFile);
  const manifestFile = require.resolve(`${PARSER}/package.json`);
  const { module: entry } = manifestSchema.parse(JSON.parse(readFileSync(manifestFile, "utf8")));
  // The module Svelte's own import loads, not a second copy of it: Node gives `require` of a module the same instance
  const { prototype } = parserSchema.parse(require(path.join(path.dirname(manifestFile), entry))).Parser;
  if (!prototype[IS_READING]) {
    readResources({
      prototype,
      manifestFile
    });
  }

  reading.add(compilerFile);
}

/** Has every parser of one copy of acorn read what Svelte gives it as the version that has `using`. */
function readResources({ prototype, manifestFile }: { prototype: ParserPrototype; manifestFile: string }) {
  const { isUsingKeyword } = prototype;
  if (!isUsingKeyword) {
    throw new Error(
      `intellij-svelte cannot have Svelte read \`using\`: ${manifestFile} is an acorn without it; update it to 8.15 or newer`
    );
  }

  prototype.isUsingKeyword = function (...given) {
    const isSvelte = this.options.ecmaVersion === EcmaVersion.SVELTE;
    if (isSvelte) {
      this.options.ecmaVersion = EcmaVersion.RESOURCES;
    }

    return isUsingKeyword.apply(this, given);
  };
  prototype[IS_READING] = true;
}

/**
 * Why a component does not compile, when its script opens a resource at its top: the script is the setup of an instance,
 * so what `using` holds would be disposed before the instance is drawn.
 *
 * @param options - What `parse` made of the component, and its source.
 * @returns The error's message, or nothing for a component that opens none there.
 * @example
 *   const message = earlyDisposal({ root: parse(source, { modern: true }), source });
 */
export function earlyDisposal(options: { root: Pick<AST.Root, "instance">; source: string }) {
  return shared.earlyDisposal(options);
}
