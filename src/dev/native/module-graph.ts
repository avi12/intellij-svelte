import { readFileSync } from "node:fs";
import type { LoadFnOutput, LoadHookContext, ResolveFnOutput, ResolveHookContext } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

import { init, parse } from "es-module-lexer";

import { createHotContext, type HotRegistrations } from "./hot.ts";
import type { PushedModule, RuntimeMessage } from "./protocol.ts";
import { trackTimers } from "./timers.ts";

// The project modules the runtime holds. Node evaluates each version under its own URL, the file's own with a
// version query, so `import.meta.url` and the paths read from it stay right. Node's module map never forgets a URL,
// so every replaced version stays in memory until the process ends.

/** Marks the URL of a project module's version. */
const VERSION_QUERY = "?svelte-hot=";
const EXTERNAL_PREFIX = "external:";
const HOT_KEY = "svelte-hot";
/** Runs before the module's first statement, on its first line, so line numbers stay the server's. */
const PREAMBLE = `globalThis[Symbol.for(${JSON.stringify(HOT_KEY)})](import.meta);`;
const DEPENDENCY_CONDITIONS = ["development", "browser", "svelte", "module", "import", "default"];
/** `node:`, `intellij-svelte:`: a specifier with a scheme is not the server's to send (a drive letter is one letter). */
const URL_SPECIFIER = /^[a-z][\w+.-]+:/iu;

/** The part of a module's `import.meta` the preamble hands over. */
interface HotMeta {
  url: string;
  hot?: ReturnType<typeof createHotContext>;
}

/** One version of one module. */
export interface ModuleVersion extends HotRegistrations {
  id: string;
  url: string;
  /** The project modules it imports, statically or through `import("...")` with a literal. */
  imports: string[];
  /** The timers its code started, which end when it is replaced. */
  timers: Set<NodeJS.Timeout>;
}

function projectImportsOf(code: string) {
  const [imports] = parse(code);
  // `external:` has a scheme too, so it is left out with the rest.
  return imports.flatMap(({ specifier }) => (specifier && !URL_SPECIFIER.test(specifier) ? [specifier] : []));
}

/**
 * The runtime's cache of project modules: fetches their code from the server, gives Node the hooks that load it,
 * and swaps versions with a way back.
 *
 * @param options - How a module's code is asked for, and the way to the server.
 * @returns The graph.
 * @example
 *   const graph = await createModuleGraph({ fetchCode, send });
 *   registerHooks(graph.hooks);
 */
export async function createModuleGraph({
  fetchCode,
  send
}: {
  fetchCode: (id: string) => Promise<string>;
  send: (message: RuntimeMessage) => void;
}) {
  await init();

  let versions = new Map<string, ModuleVersion>();
  let versionCount = 0;
  const requests = new Map<string, Promise<ModuleVersion>>();
  /** The code of versions Node has not loaded yet, and the versions that have not run their first statement. */
  const unloaded = new Map<string, string>();
  const unevaluated = new Map<string, ModuleVersion>();
  const hotData = new Map<string, Record<string, unknown>>();
  /** The timers of every version, by its URL. */
  const timersByUrl = new Map<string, Set<NodeJS.Timeout>>();
  trackTimers(url => timersByUrl.get(url));

  function dataOf(id: string) {
    const data = hotData.get(id) ?? {};
    hotData.set(id, data);
    return data;
  }

  function attachHot(meta: HotMeta) {
    const version = unevaluated.get(meta.url);
    if (!version) {
      return;
    }

    unevaluated.delete(meta.url);
    meta.hot = createHotContext({
      id: version.id,
      registrations: version,
      data: dataOf(version.id),
      send
    });
  }

  Object.defineProperty(globalThis, Symbol.for(HOT_KEY), {
    configurable: true,
    value: attachHot
  });

  function add({ id, code }: PushedModule) {
    versionCount += 1;
    const version: ModuleVersion = {
      id,
      url: `${pathToFileURL(id).href}${VERSION_QUERY}${versionCount}`,
      imports: projectImportsOf(code),
      accepts: [],
      dependencyAccepts: new Map(),
      disposes: [],
      timers: new Set()
    };
    timersByUrl.set(version.url, version.timers);
    unloaded.set(version.url, PREAMBLE + code);
    unevaluated.set(version.url, version);
    versions.set(id, version);
    return version;
  }

  async function create(id: string) {
    return add({
      id,
      code: await fetchCode(id)
    });
  }

  async function versionOf(id: string) {
    const cached = versions.get(id);
    if (cached) {
      return cached;
    }

    const request = requests.get(id) ?? create(id).finally(() => requests.delete(id));
    requests.set(id, request);
    return request;
  }

  /** Fetches whatever of `id` and its imports is missing: Node's hooks are synchronous, so all of it comes first. */
  async function fetchTree({ id, visited }: { id: string; visited: Set<string> }) {
    if (visited.has(id)) {
      return;
    }

    visited.add(id);
    const { imports } = await versionOf(id);
    await Promise.all(
      imports.map(imported =>
        fetchTree({
          id: imported,
          visited
        })
      )
    );
  }

  async function prefetch(id: string) {
    await fetchTree({
      id,
      visited: new Set()
    });
  }

  /** Every module held, as the server sent it and with what it accepts. */
  function held() {
    return [...versions.values()].flatMap(({ id, url, accepts, dependencyAccepts }) => {
      const source = unloaded.get(url);
      return source === undefined
        ? []
        : [
            {
              id,
              code: source.slice(PREAMBLE.length),
              isSelfAccepting: accepts.length > 0,
              acceptedDependencies: [...dependencyAccepts.keys()]
            }
          ];
    });
  }

  return {
    held,
    hooks: {
      resolve(
        specifier: string,
        context: ResolveHookContext,
        nextResolve: (specifier: string, context?: Partial<ResolveHookContext>) => ResolveFnOutput
      ) {
        const isProjectParent = context.parentURL?.includes(VERSION_QUERY) ?? false;
        const version = isProjectParent ? versions.get(specifier) : undefined;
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

        const isRequire = context.conditions.includes("require");
        return isRequire
          ? nextResolve(specifier, context)
          : nextResolve(specifier, {
              ...context,
              conditions: DEPENDENCY_CONDITIONS
            });
      },
      load(
        url: string,
        context: LoadHookContext,
        nextLoad: (url: string, context?: Partial<LoadHookContext>) => LoadFnOutput
      ) {
        if (!url.includes(VERSION_QUERY)) {
          return nextLoad(url, context);
        }

        const source = unloaded.get(url);
        if (source === undefined) {
          throw new Error(`svelte-hot: no code for ${url}`);
        }

        // Kept: Node loads one URL again for each set of import attributes it is imported with.
        // `with { type: "json" }` asks for JSON itself: Node rejects a module's text under that attribute.
        if (context.importAttributes?.type === "json") {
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
    },
    /** The version of a module that is current, when one was fetched. */
    current(id: string) {
      return versions.get(id);
    },
    /** The `import.meta.hot.data` of a module, the same object for all its versions. */
    dataOf,
    prefetch,
    /** Imports the current version of a module, fetching what it needs first. */
    async load(id: string) {
      await prefetch(id);
      const { url } = await versionOf(id);
      const module: unknown = await import(url);
      return module;
    },
    /** Makes the code the server sent the current version of each module, so none of it is fetched. */
    supply(modules: readonly PushedModule[]) {
      for (const module of modules) {
        add(module);
      }
    },
    /**
     * Forgets the current versions of `ids`.
     *
     * @returns The versions forgotten, and `restore`, which puts the graph back as it was.
     */
    drop(ids: readonly string[]) {
      const before = new Map(versions);
      const dropped = ids.flatMap(id => before.get(id) ?? []);
      for (const id of ids) {
        versions.delete(id);
      }

      return {
        dropped,
        restore() {
          // What was never run is not coming back.
          for (const [id, version] of versions) {
            const isReplacement = before.get(id) !== version;
            if (isReplacement) {
              unevaluated.delete(version.url);
              unloaded.delete(version.url);
            }
          }

          versions = before;
        }
      };
    }
  };
}
