import { readFileSync } from "node:fs";
import type { LoadFnOutput, LoadHookContext, ResolveFnOutput, ResolveHookContext } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { init, parse } from "es-module-lexer";

import * as moduleFormats from "#src/dev/native/module-format.js";
import type { PushedModule, RuntimeMessage } from "#src/dev/native/protocol.js";
import * as language from "#src/polyfills/table.js";

import { codeOfCompiled, evaluateModule, importsOfFunctionModule } from "./evaluate/evaluate.ts";
import { resolveRequest } from "./evaluate/meta-resolve.ts";
import { type GraphState, type ModuleVersion, PREAMBLE, VERSION_QUERY } from "./graph-state.ts";
import { createHotContext } from "./hot.ts";

// The behavior of the module graph, on the state `graph-state.ts` keeps. Node evaluates each version under its own
// URL, the file's own with a version query, so `import.meta.url` and the paths read from it stay right. Node's
// module map never forgets a URL, so every replaced version stays in memory until the process ends.

const EXTERNAL_PREFIX = "external:";
const DEPENDENCY_CONDITIONS = ["development", "browser", "svelte", "module", "import", "default"];

/** What the lexer reads for the part of a specifier that the code computes; no file name on Windows has it. */
const COMPUTED_PART = "*";

/** The part of a module's `import.meta` the preamble hands over. */
interface HotMeta {
  url: string;
  hot?: ReturnType<typeof createHotContext>;
}

/** What every call of the engine works on: the graph's state and the way to the server. */
export interface GraphContext {
  state: GraphState;
  fetchCode: (id: string) => Promise<string>;
  send: (message: RuntimeMessage) => void;
}

function projectImportsOf(code: string) {
  const [imports] = parse(code);
  // The server writes a project module as its absolute path: what is still relative, or a pattern, is a template that
  // the code fills in as it runs. `external:` has a scheme too, so it is left out with the rest.
  return imports.flatMap(({ specifier }) => {
    const isProject = typeof specifier === "string" && path.isAbsolute(specifier) && !specifier.includes(COMPUTED_PART);
    return isProject ? [specifier] : [];
  });
}

/**
 * Makes ready what the first graph needs once: the lexer, and the methods of the language this Node lacks, which a build
 * brings along.
 *
 * @example
 *   await initializeEngine();
 */
export async function initializeEngine() {
  language.installPolyfills();
  await init();
}

/**
 * The `import.meta.hot.data` of a module, the same object for all its versions.
 *
 * @example
 *   const data = dataOf({ context, id });
 */
export function dataOf({ context, id }: { context: GraphContext; id: string }) {
  const { hotData } = context.state;
  const data = hotData.get(id) ?? {};
  hotData.set(id, data);
  return data;
}

/**
 * Gives a module's `import.meta` its `hot`, when the version has not run yet.
 *
 * @example
 *   attachHot({ context, meta });
 */
export function attachHot({ context, meta }: { context: GraphContext; meta: HotMeta }) {
  const { unevaluated } = context.state;
  const version = unevaluated.get(meta.url);
  if (!version) {
    return;
  }

  unevaluated.delete(meta.url);
  meta.hot = createHotContext({
    id: version.id,
    registrations: version,
    data: dataOf({
      context,
      id: version.id
    }),
    send: context.send
  });
}

function add({ context, module }: { context: GraphContext; module: PushedModule }) {
  const { state } = context;
  const { id, code } = module;
  state.versionCount += 1;
  const version: ModuleVersion = {
    id,
    url: `${pathToFileURL(id).href}${VERSION_QUERY}${state.versionCount}`,
    imports:
      moduleFormats.moduleFormat() === moduleFormats.ModuleFormat.FUNCTION
        ? importsOfFunctionModule(code)
        : projectImportsOf(code),
    accepts: [],
    dependencyAccepts: new Map(),
    disposes: [],
    timers: new Set()
  };
  state.timersByUrl.set(version.url, version.timers);
  state.unloaded.set(version.url, PREAMBLE + code);
  state.unevaluated.set(version.url, version);
  state.versions.set(id, version);
  return version;
}

async function create({ context, id }: { context: GraphContext; id: string }) {
  return add({
    context,
    module: {
      id,
      code: await context.fetchCode(id)
    }
  });
}

async function versionOf({ context, id }: { context: GraphContext; id: string }) {
  const { versions, requests } = context.state;
  const cached = versions.get(id);
  if (cached) {
    return cached;
  }

  const request =
    requests.get(id) ??
    create({
      context,
      id
    }).finally(() => requests.delete(id));
  requests.set(id, request);
  return request;
}

/** Fetches whatever of `id` and its imports is missing: Node's hooks are synchronous, so all of it comes first. */
async function fetchTree({ context, id, visited }: { context: GraphContext; id: string; visited: Set<string> }) {
  if (visited.has(id)) {
    return;
  }

  visited.add(id);
  const { imports } = await versionOf({
    context,
    id
  });
  // All of them end before a failure is reported: one still under way would add its module to a graph already put back
  const fetched = await Promise.allSettled(
    imports.map(imported =>
      fetchTree({
        context,
        id: imported,
        visited
      })
    )
  );
  const failed = fetched.find(result => result.status === "rejected");
  if (failed) {
    throw failed.reason;
  }
}

/**
 * Fetches a module and what it imports, whatever is missing.
 *
 * @example
 *   await prefetch({ context, id });
 */
export async function prefetch({ context, id }: { context: GraphContext; id: string }) {
  await fetchTree({
    context,
    id,
    visited: new Set()
  });
}

/**
 * Every module held, as the server sent it and with what it accepts.
 *
 * @example
 *   const modules = held(context);
 */
export function held({ state }: GraphContext) {
  return [...state.versions.values()].flatMap(({ id, url, accepts, dependencyAccepts, compiled }) => {
    const source = state.unloaded.get(url);
    // A version that has run in the function format keeps its code in the compiled function alone
    const code = source === undefined ? compiled && codeOfCompiled(compiled) : source.slice(PREAMBLE.length);
    return code === undefined
      ? []
      : [
          {
            id,
            code,
            isSelfAccepting: accepts.length > 0,
            acceptedDependencies: [...dependencyAccepts.keys()]
          }
        ];
  });
}

/**
 * Node's resolve hook for the project's modules.
 *
 * @example
 *   const resolved = resolveHook({ context, specifier, hook, nextResolve });
 */
export function resolveHook({
  context,
  specifier,
  hook,
  nextResolve
}: {
  context: GraphContext;
  specifier: string;
  hook: ResolveHookContext;
  nextResolve: (specifier: string, context?: Partial<ResolveHookContext>) => ResolveFnOutput;
}) {
  const asked = resolveRequest(specifier);
  if (asked !== undefined) {
    return nextResolve(asked.wanted, {
      ...hook,
      parentURL: asked.parentURL,
      conditions: DEPENDENCY_CONDITIONS
    });
  }

  const isProjectParent = hook.parentURL?.includes(VERSION_QUERY) ?? false;
  const version = isProjectParent ? context.state.versions.get(specifier) : undefined;
  const isExternal = specifier.startsWith(EXTERNAL_PREFIX);
  const url =
    version?.url ??
    (isExternal ? specifier.slice(EXTERNAL_PREFIX.length) : undefined) ??
    (specifier.includes(VERSION_QUERY) ? specifier : undefined);
  if (url !== undefined) {
    return {
      url,
      shortCircuit: true
    };
  }

  const isRequire = hook.conditions.includes("require");
  return isRequire
    ? nextResolve(specifier, hook)
    : nextResolve(specifier, {
        ...hook,
        conditions: DEPENDENCY_CONDITIONS
      });
}

/**
 * Node's load hook for the project's modules.
 *
 * @throws {Error} When no code was supplied for the URL.
 * @example
 *   const loaded = loadHook({ context, url, hook, nextLoad });
 */
export function loadHook({
  context,
  url,
  hook,
  nextLoad
}: {
  context: GraphContext;
  url: string;
  hook: LoadHookContext;
  nextLoad: (url: string, context?: Partial<LoadHookContext>) => LoadFnOutput;
}) {
  if (!url.includes(VERSION_QUERY)) {
    return nextLoad(url, hook);
  }

  const source = context.state.unloaded.get(url);
  if (source === undefined) {
    throw new Error(`svelte-hot: no code for ${url}`);
  }

  // Kept: Node loads one URL again for each set of import attributes it is imported with.
  // `with { type: "json" }` asks for JSON itself: Node rejects a module's text under that attribute.
  if (hook.importAttributes?.type === "json") {
    return {
      format: "json" as const,
      source: readFileSync(fileURLToPath(url.slice(0, url.indexOf(VERSION_QUERY))), "utf8"),
      shortCircuit: true
    };
  }

  return {
    format: "module" as const,
    source,
    shortCircuit: true
  };
}

/**
 * Imports the current version of a module, fetching what it needs first.
 *
 * @example
 *   const module = await loadModule({ context, id });
 */
export async function loadModule({ context, id }: { context: GraphContext; id: string }) {
  await prefetch({
    context,
    id
  });
  const { url } = await versionOf({
    context,
    id
  });
  if (moduleFormats.moduleFormat() === moduleFormats.ModuleFormat.FUNCTION) {
    return evaluateModule({
      context: {
        state: context.state,
        send: context.send,
        dataOf: other =>
          dataOf({
            context,
            id: other
          }),
        prefetch: other =>
          prefetch({
            context,
            id: other
          })
      },
      id
    });
  }

  const module: unknown = await import(url);
  return module;
}

/**
 * Makes the code the server sent the current version of each module, so none of it is fetched.
 *
 * @example
 *   supply({ context, modules });
 */
export function supply({ context, modules }: { context: GraphContext; modules: readonly PushedModule[] }) {
  for (const module of modules) {
    add({
      context,
      module
    });
  }
}

/**
 * Forgets the current versions of `ids`.
 *
 * @returns The versions forgotten, `restore`, which puts the graph back as it was, and `retire`, which lets go of what
 *   they held once their replacements run, so a long session keeps the code of the current versions alone.
 * @example
 *   const { dropped, restore, retire } = drop({ context, ids });
 */
export function drop({ context, ids }: { context: GraphContext; ids: readonly string[] }) {
  const { state } = context;
  const before = new Map(state.versions);
  const dropped = ids.flatMap(id => before.get(id) ?? []);
  for (const id of ids) {
    state.versions.delete(id);
  }

  return {
    dropped,
    /** Forgets what a version replaced for good held: its code, its timers' owner and its place to run. */
    retire() {
      for (const { url } of dropped) {
        state.unevaluated.delete(url);
        state.unloaded.delete(url);
        state.timersByUrl.delete(url);
      }
    },
    restore() {
      // What was never run is not coming back.
      for (const [id, version] of state.versions) {
        const isReplacement = before.get(id) !== version;
        if (isReplacement) {
          // What it started before another module failed must not run beside the old version's own
          for (const timer of version.timers) {
            clearTimeout(timer);
          }

          state.unevaluated.delete(version.url);
          state.unloaded.delete(version.url);
        }
      }

      state.versions = before;
    }
  };
}
