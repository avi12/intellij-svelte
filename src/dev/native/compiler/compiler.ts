import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { type CompileRequest, NativeMessageType, type RuntimeMessage } from "#src/dev/native/protocol.js";
import { errorMessage } from "#src/lib/errors.js";
import type { SvelteCompiler } from "#src/vite/compile.js";
import { readUsing } from "#src/vite/javascript/using.js";
import { loadSvelteSettings, type Preprocessed } from "#src/vite/svelte/svelte-settings.js";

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
const COMPONENT_EXTENSION = ".svelte";
// An import's query reaches the compiler with the id; none means anything to this one
const QUERY = /\?.*$/u;
const manifestSchema = z.object({ exports: z.object({ "./compiler": z.object({ default: z.string() }) }) });

/**
 * The project's own compiler: the compiled code must match the runtime the project installed. It is imported as the
 * module the package's own import of the same installation loads, so there is one copy of it in memory.
 */
async function loadProjectCompiler(root: string) {
  const manifestFile = createRequire(path.join(root, "package.json")).resolve("svelte/package.json");
  const manifest: unknown = JSON.parse(await readFile(manifestFile, "utf8"));
  const entry = manifestSchema.parse(manifest).exports["./compiler"].default;
  const { href } = pathToFileURL(path.join(path.dirname(manifestFile), entry));
  readUsing(href);
  const loaded: unknown = await import(href);
  return compilerSchema.parse(loaded);
}

/**
 * What answers the server's compile requests. A component of a project with a `svelte.config.*` is preprocessed first,
 * so its answer comes later; every other file is answered at once.
 *
 * @param root - The project folder, whose `svelte` compiles its files.
 * @returns A function that answers one request.
 * @throws {Error} When the project's compiler cannot be loaded.
 * @example
 *   const compile = await createCompiler("C:/todo");
 *   transport.send(await compile(request));
 */
export async function createCompiler(root: string) {
  const compiler = await loadProjectCompiler(root);
  const settings = await loadSvelteSettings(root);
  const folder = root.replaceAll("\\", "/");

  function answer({ request, processed }: { request: CompileRequest; processed: Preprocessed }) {
    const { requestId, id } = request;
    const { inputs } = processed;
    try {
      if ("error" in processed) {
        throw new Error(processed.error);
      }

      return {
        type: NativeMessageType.COMPILED,
        requestId,
        code: moduleSource({
          id,
          source: processed.code,
          root: folder,
          compiler,
          compilerOptions: processed.compilerOptions,
          sourcemap: processed.map
        }),
        inputs
      } satisfies RuntimeMessage;
    } catch (error) {
      return {
        type: NativeMessageType.COMPILE_FAILED,
        requestId,
        message: `${id}: ${errorMessage(error)}`,
        inputs
      } satisfies RuntimeMessage;
    }
  }

  return (asked: CompileRequest) => {
    const request = {
      ...asked,
      id: asked.id.replace(QUERY, "")
    };
    const { id, source } = request;
    const isComponent = id.endsWith(COMPONENT_EXTENSION);
    const isPreprocessed = isComponent && settings.hasConfig();
    if (isPreprocessed) {
      return settings
        .preprocess({
          id,
          source
        })
        .then(processed =>
          answer({
            request,
            processed
          })
        );
    }

    return answer({
      request,
      processed: {
        code: source,
        compilerOptions: {},
        // A config that appears compiles the component again
        inputs: isComponent ? settings.configCandidates() : []
      }
    });
  };
}
