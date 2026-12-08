import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { type CompileRequest, NativeMessageType, type RuntimeMessage } from "#src/dev/native/protocol.js";
import { errorMessage } from "#src/lib/errors.js";
import type { SvelteCompiler } from "#src/vite/compile.js";

import { moduleSource } from "./module-source.ts";

// The compiler of `tooling/PROTOCOL.md`, which runs in the runtime's own process: one process, and one copy of the
// compiler.

function isFunction(value: unknown) {
  return typeof value === "function";
}

const compilerSchema = z.object({
  compile: z.custom<SvelteCompiler["compile"]>(isFunction),
  compileModule: z.custom<SvelteCompiler["compileModule"]>(isFunction),
  parse: z.custom<SvelteCompiler["parse"]>(isFunction)
});
const manifestSchema = z.object({ exports: z.object({ "./compiler": z.object({ default: z.string() }) }) });

/**
 * The project's own compiler: the compiled code must match the runtime the project installed. It is imported as the
 * module the package's own import of the same installation loads, so there is one copy of it in memory.
 */
async function loadProjectCompiler(root: string) {
  const manifestFile = createRequire(path.join(root, "package.json")).resolve("svelte/package.json");
  const manifest: unknown = JSON.parse(await readFile(manifestFile, "utf8"));
  const entry = manifestSchema.parse(manifest).exports["./compiler"].default;
  const loaded: unknown = await import(pathToFileURL(path.join(path.dirname(manifestFile), entry)).href);
  return compilerSchema.parse(loaded);
}

/**
 * What answers the server's compile requests.
 *
 * @param root - The project folder, whose `svelte` compiles its files.
 * @returns A function that answers one request.
 * @throws {Error} When the project's compiler cannot be loaded.
 * @example
 *   const compile = await createCompiler("C:/todo");
 *   transport.send(compile(request));
 */
export async function createCompiler(root: string) {
  const compiler = await loadProjectCompiler(root);
  const folder = root.replaceAll("\\", "/");
  return ({ requestId, id, source }: CompileRequest) => {
    try {
      return {
        type: NativeMessageType.COMPILED,
        requestId,
        code: moduleSource({
          id,
          source,
          root: folder,
          compiler
        })
      } satisfies RuntimeMessage;
    } catch (error) {
      return {
        type: NativeMessageType.COMPILE_FAILED,
        requestId,
        message: `${id}: ${errorMessage(error)}`
      } satisfies RuntimeMessage;
    }
  };
}
