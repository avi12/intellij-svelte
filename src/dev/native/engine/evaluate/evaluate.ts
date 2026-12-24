import path from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";

import { z } from "zod";

import { forwardFunction } from "#src/dev/native/engine/evaluate/forward.js";
import { liveNamespace } from "#src/dev/native/engine/evaluate/live-namespace.js";
import {
  type GraphState,
  type ModuleExports,
  type ModuleFunction,
  type ModuleVersion,
  PREAMBLE,
  VERSION_QUERY
} from "#src/dev/native/engine/graph-state.js";
import { createHotContext } from "#src/dev/native/engine/hot.js";
import type { RuntimeMessage } from "#src/dev/native/protocol.js";
import * as textImports from "#src/vite/javascript/text-imports.js";

import { resolveFrom } from "./meta-resolve.ts";
import { isTellingOfImports, ready, startedOf } from "./waiting.ts";

// Runs a module the server sent in the function format (`tooling/crates/hot-core/.../function_format.rs`): the code is
// the body of an async function, called with the helpers below. A version that nothing holds is freed, which Node's own
// module map never does for a URL it imported.

const EXTERNAL_PREFIX = "external:";
const URL_SPECIFIER = /^[a-z][\w+.-]+:/iu;
const PARAMETERS = [
  "__vite_ssr_import__",
  "__vite_ssr_dynamic_import__",
  "__vite_ssr_exports__",
  "__vite_ssr_exportName__",
  "__vite_ssr_exportAll__",
  "__vite_ssr_import_meta__",
  "__vite_ssr_forward__",
  "__vite_ssr_ready__"
];
/** What the module's code is wrapped in, as the compiled function's text starts. */
const BODY_START = ') {"use strict";';
const FUNCTION_HEAD = `async function (${PARAMETERS.join(", ")}${BODY_START}`;
const FUNCTION_TAIL = "\n}";
/** The server writes each specifier it asks for as a JSON string, straight after the helper's `(`. */
const IMPORT_CALL = /__vite_ssr_(?:dynamic_)?import__\(("(?:[^"\\]|\\.)*")/gu;

/** What evaluating needs of the graph. */
export interface EvaluationContext {
  state: GraphState;
  send: (message: RuntimeMessage) => void;
  dataOf: (id: string) => Record<string, unknown>;
  prefetch: (id: string) => Promise<void>;
}

/**
 * The project modules a function-format module imports, which the graph fetches before it runs.
 *
 * @param code - The module as the server sent it.
 * @returns The specifiers, with none that has a scheme (`external:`, `node:`).
 * @example
 *   importsOfFunctionModule('const a = await __vite_ssr_import__("/p/a.ts");'); // ["/p/a.ts"]
 */
export function importsOfFunctionModule(code: string) {
  const specifiers = [...code.matchAll(IMPORT_CALL)].flatMap(([, quoted]) => {
    const specifier: unknown = quoted === undefined ? undefined : JSON.parse(quoted);
    return typeof specifier === "string" && !URL_SPECIFIER.test(specifier) ? [specifier] : [];
  });
  return [...new Set(specifiers)];
}

function newExports() {
  const exports: ModuleExports = Object.create(null);
  Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
  return exports;
}

function importNative({
  specifier,
  attributes
}: {
  specifier: string;
  attributes: Record<string, string> | undefined;
}) {
  const url = specifier.startsWith(EXTERNAL_PREFIX) ? specifier.slice(EXTERNAL_PREFIX.length) : specifier;
  return attributes === undefined ? import(url) : import(url, { with: attributes });
}

const attributesSchema = z.record(z.string(), z.string()).optional();
/** What goes with a static import, which the server wrote. */
const metaSchema = z.object({ attributes: attributesSchema }).optional();
/** The options of an `import()`, which the author wrote. */
const optionsSchema = z.object({ with: attributesSchema }).optional();

function isModuleFunction(value: unknown): value is ModuleFunction {
  return typeof value === "function";
}

function compile({ code, url }: { code: string; url: string }) {
  const prefix = `(${FUNCTION_HEAD}`;
  // The code starts on the line the server wrote it on, so a stack trace and a source map keep its line numbers
  const script = new Script(`${prefix}${code}${FUNCTION_TAIL})`, {
    filename: url,
    columnOffset: -prefix.length
  });
  const compiled: unknown = script.runInThisContext();
  if (!isModuleFunction(compiled)) {
    throw new TypeError(`svelte-hot: ${url} did not compile to a function`);
  }

  return compiled;
}

/**
 * The code of a version that has run, as the server sent it, read from the compiled function's own text.
 *
 * @param compiled - The version's compiled code.
 * @returns The module's code, without the preamble.
 * @example
 *   const code = codeOfCompiled(version.compiled);
 */
export function codeOfCompiled(compiled: ModuleFunction) {
  const text = Function.prototype.toString.call(compiled);
  // Not by the length of the head: an engine before this one may have passed fewer helpers
  return text.slice(text.indexOf(BODY_START) + BODY_START.length, -FUNCTION_TAIL.length);
}

/**
 * Runs the current version of a module, and the project modules it imports, once each.
 *
 * @param options - The graph and the module's id.
 * @returns The module's exports.
 * @throws {Error} When the module, or one it imports, throws.
 * @example
 *   const exports = await evaluateModule({ context, id });
 */
export function evaluateModule({ context, id }: { context: EvaluationContext; id: string }) {
  return importProject({
    context,
    id,
    chain: []
  });
}

async function importProject({
  context,
  id,
  chain,
  importer
}: {
  context: EvaluationContext;
  id: string;
  /** The versions that are importing this one, outermost first. */
  chain: readonly ModuleVersion[];
  /** The version whose code imports it statically and asks for what still runs once it has all its imports. */
  importer?: ModuleVersion | undefined;
}) {
  let version = context.state.versions.get(id);
  if (!version) {
    await context.prefetch(id);
    version = context.state.versions.get(id);
  }

  if (!version) {
    throw new Error(`svelte-hot: no code for ${id}`);
  }

  // A module that is importing this one, however far up, is a cycle, which sees the exports so far, as ES modules do;
  // any other module still running (a sibling with top level await) is waited for
  const isCycle = !version.isSettled && chain.includes(version);
  if (isCycle) {
    return version.exports;
  }

  const evaluation =
    version.evaluation ??
    run({
      context,
      version,
      chain
    });
  if (!importer) {
    return evaluation;
  }

  await startedOf({
    version,
    evaluation,
    importer
  });
  return version.exports;
}

function run({
  context,
  version,
  chain
}: {
  context: EvaluationContext;
  version: ModuleVersion;
  chain: readonly ModuleVersion[];
}) {
  const exports = newExports();
  version.exports = exports;
  version.evaluation = execute({
    context,
    version,
    exports,
    chain: [...chain, version]
  }).finally(() => {
    version.isSettled = true;
  });
  return version.evaluation;
}

async function execute({
  context,
  version,
  exports,
  chain
}: {
  context: EvaluationContext;
  version: ModuleVersion;
  exports: ModuleExports;
  chain: readonly ModuleVersion[];
}) {
  const { state, send, dataOf } = context;
  const source = state.unloaded.get(version.url);
  if (source === undefined) {
    throw new Error(`svelte-hot: no code for ${version.url}`);
  }

  state.unevaluated.delete(version.url);
  const filePath = fileURLToPath(version.url.slice(0, version.url.indexOf(VERSION_QUERY)));
  const meta = {
    url: version.url,
    filename: filePath,
    dirname: filePath.slice(0, Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"))),
    resolve: (specifier: string) =>
      resolveFrom({
        specifier: String(specifier),
        parentUrl: version.url
      }),
    hot: createHotContext({
      id: version.id,
      registrations: version,
      data: dataOf(version.id),
      send
    })
  };

  // Only while the code runs: a cycle is a module that is importing this one now. Every function the code keeps (an
  // `import()` in a handler, the getters of `export *`) holds what this closure holds, so the versions that first
  // imported this one, and all they hold, would live as long as this version does, also after they are replaced
  let importing = chain;
  async function load({
    written,
    attributes,
    importer: staticImporter
  }: {
    written: string;
    attributes: Record<string, string> | undefined;
    importer?: ModuleVersion | undefined;
  }) {
    // A specifier the code computes is as the author wrote it, so a relative one starts at this module's folder
    const specifier = written.startsWith(".") ? path.resolve(meta.dirname, written).replaceAll("\\", "/") : written;
    const isProject =
      state.versions.has(specifier) || !(URL_SPECIFIER.test(specifier) || specifier.startsWith(EXTERNAL_PREFIX));
    if (!isProject) {
      return importNative({
        specifier,
        attributes
      });
    }

    // The server names the text of a file it was told of; a path the code computed is named here
    const id = textImports.asksForText(attributes) ? `${specifier}${textImports.TEXT_QUERY}` : specifier;
    const first = await importProject({
      context,
      id,
      chain: importing,
      importer: staticImporter
    });
    return liveNamespace({
      state,
      id,
      first
    });
  }

  const isWaitingOnce = isTellingOfImports(source);
  function importer(...request: [specifier: string, meta?: unknown]) {
    const [written, importMeta] = request;
    return load({
      written,
      attributes: metaSchema.parse(importMeta)?.attributes,
      importer: isWaitingOnce ? version : undefined
    });
  }

  // Anything can be asked for, as `import(new URL(...))` does
  async function dynamicImporter(...request: [specifier: unknown, options?: unknown]) {
    const [written, options] = request;
    return load({
      written: String(written),
      attributes: optionsSchema.parse(options)?.with
    });
  }

  const compiled = compile({
    code: source.slice(PREAMBLE.length),
    url: version.url
  });
  // The function's text is the code from now on: a version that has run is never compiled again
  version.compiled = compiled;
  state.unloaded.delete(version.url);
  try {
    await compiled(
      importer,
      dynamicImporter,
      exports,
      (...definition: [string, () => unknown]) => {
        const [name, read] = definition;
        return Object.defineProperty(exports, name, {
          enumerable: true,
          configurable: true,
          get: read
        });
      },
      (other: ModuleExports) => {
        for (const name of Object.keys(other)) {
          if (name !== "default" && !(name in exports)) {
            Object.defineProperty(exports, name, {
              enumerable: true,
              configurable: true,
              get: () => other[name]
            });
          }
        }
      },
      meta,
      (...forwarded: [string, unknown]) => {
        const [name, latest] = forwarded;
        return forwardFunction({
          state,
          version,
          name,
          latest
        });
      },
      (isAwaiting: boolean) =>
        ready({
          version,
          isAwaiting
        })
    );
  } finally {
    importing = [];
  }

  return exports;
}
