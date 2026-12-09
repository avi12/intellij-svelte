// Modules of the framework that hold nothing, imported again after an edit: the compiler and what it is made of.

import { existsSync, watch } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { errorMessage } from "#src/lib/errors.js";

const QUIET_MILLISECONDS = 500;
/** Marks the URL of a reloaded version, and of what it imports from its own folder. */
const RELOAD_MARK = "?reload";

/**
 * Keeps one module, and what it imports from its own folder, current with the files.
 *
 * @param options - The module's file, what makes the value used from the module, whether its folder is watched,
 *   and where the lines go.
 * @returns `current`, the value of the newest version that loaded, and `close`, which ends the watching.
 * @example
 *   const compiler = await reloadable({ file, make: module => module, isWatched: true });
 */
export async function reloadable<Value>({
  file,
  make,
  isWatched,
  say = console.error
}: {
  file: string;
  make: (module: unknown) => Promise<Value>;
  isWatched: boolean;
  say?: (line: string) => void;
}) {
  const folder = `${pathToFileURL(path.dirname(file)).href}/`;
  // Named for the module, so two reloaded modules never share a version of what they both import
  const reloadQuery = `${RELOAD_MARK}-${path.basename(file)}=`;
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      const resolved = nextResolve(specifier, context);
      const [, version] = context.parentURL?.split(reloadQuery) ?? [];
      const isOfVersion =
        version !== undefined && resolved.url.startsWith(folder) && !resolved.url.includes(RELOAD_MARK);
      return isOfVersion
        ? {
            ...resolved,
            url: `${resolved.url}${reloadQuery}${version}`
          }
        : resolved;
    }
  });
  let versionCount = 0;

  async function load() {
    versionCount += 1;
    const module: unknown = await import(`${pathToFileURL(file).href}${reloadQuery}${versionCount}`);
    return make(module);
  }

  let value = await load();
  let timer: NodeJS.Timeout | undefined;
  let queue = Promise.resolve();

  async function reload() {
    try {
      value = await load();
      say(`[hot] ${path.basename(file)} reloaded`);
    } catch (error) {
      say(`${path.basename(file)} did not load, the one before is kept: ${errorMessage(error)}`);
    }
  }

  const isWatching = isWatched && existsSync(file);
  const watcher = isWatching
    ? watch(path.dirname(file), () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          queue = queue.then(reload);
        }, QUIET_MILLISECONDS);
      })
    : undefined;
  return {
    current: () => value,
    /** Loads the module again now, for a change its own folder does not show. */
    async reload() {
      queue = queue.then(reload);
      await queue;
    },
    close() {
      watcher?.close();
      clearTimeout(timer);
      hooks.deregister();
    }
  };
}

/**
 * Like {@link reloadable}, but the module is imported at the first `use`, so a start that may never need it, or needs
 * it only after the link to the IDE is up, does not wait for its imports. Edits made before the first use are read by
 * that first import.
 *
 * @param options - What `reloadable` takes.
 * @returns `use`, the value of the newest version once it is loaded, and `reload`, which loads it again if it is loaded, and `close`.
 * @example
 *   const compiler = reloadableOnUse({ file, make: module => module, isWatched: true });
 *   const value = await compiler.use();
 */
export function reloadableOnUse<Value>(options: Parameters<typeof reloadable<Value>>[0]) {
  let loading: ReturnType<typeof reloadable<Value>> | undefined;
  function loaded() {
    loading ??= reloadable(options).catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
    return loading;
  }
  return {
    async use() {
      return (await loaded()).current();
    },
    async reload() {
      await loading?.then(
        module => module.reload(),
        () => undefined
      );
    },
    /** Ends the watching, if the module was ever loaded. */
    async close() {
      (await loading?.catch(() => undefined))?.close();
    }
  };
}
