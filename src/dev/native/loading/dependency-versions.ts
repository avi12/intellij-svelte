import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, unwatchFile, watchFile } from "node:fs";
import { createRequire, findPackageJSON, type RegisterHooksOptions } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { VERSION_QUERY } from "#src/dev/native/engine/graph-state.js";

// Node keeps a module under its URL for as long as the process lives, so a package installed again keeps running its
// old code. These hooks give a dependency's URL the number of its installation, and a newer one is a newer module.

/** Marks the URL of a dependency that was installed again. */
const DEPENDENCY_QUERY = "?svelte-dep=";
const MODULES_SEGMENT = "/node_modules/";
const MANIFEST = "package.json";
const LOCKFILES = ["bun.lock", "bun.lockb", "package-lock.json", "pnpm-lock.yaml", "yarn.lock", MANIFEST];
const BARE_SPECIFIER = /^(?:@[^/]+\/)?[^./#@:][^/:]*(?=\/|$)|^@[^/]+\/[^/]+/u;
const POLL_MILLISECONDS = 300;
/** An install writes a package's files one after another. */
const QUIET_MILLISECONDS = 500;

/** The folder of the installed package a file is part of: the one right under the last `node_modules`. */
function packageFolderOf(url: string) {
  if (!url.startsWith("file:")) {
    return undefined;
  }

  const file = fileURLToPath(url).replaceAll("\\", "/");
  const start = file.lastIndexOf(MODULES_SEGMENT);
  if (start === -1) {
    return undefined;
  }

  const [first = "", second = ""] = file.slice(start + MODULES_SEGMENT.length).split("/");
  const name = first.startsWith("@") ? `${first}/${second}` : first;
  return `${file.slice(0, start)}${MODULES_SEGMENT}${name}`;
}

/** What tells one installation of a package from another; nothing while an install has its manifest away. */
function installationOf(folder: string) {
  try {
    return createHash("sha1")
      .update(readFileSync(path.join(folder, MANIFEST)))
      .digest("hex");
  } catch {
    return undefined;
  }
}

/** The folder `name` resolves to from `parentUrl`, as the files read now. */
function folderFrom({ name, parentUrl }: { name: string; parentUrl: string }) {
  try {
    const manifest = findPackageJSON(name, parentUrl);
    // The link as it points now, which Node's own resolution remembers from the first time
    const real = manifest === undefined ? undefined : path.join(realpathSync(path.dirname(manifest)), MANIFEST);
    return real === undefined ? undefined : packageFolderOf(pathToFileURL(real).href);
  } catch {
    return undefined;
  }
}

function nameOf(specifier: string) {
  const [name] = BARE_SPECIFIER.exec(specifier) ?? [];
  return name;
}

/** `url` of a file in the folder of `from`'s package, as the same file of the package in `folder`. */
function moved({ url, from, folder }: { url: string; from: string; folder: string }) {
  const file = fileURLToPath(url).replaceAll("\\", "/");
  return pathToFileURL(`${folder}${file.slice(from.length)}`).href;
}

/** The key of an import a package makes. */
function keyOf({ parent, name }: { parent: string | undefined; name: string | undefined }) {
  return `${parent} ${name}`;
}

function lockfilesAbove(root: string) {
  const found: string[] = [];
  let folder = root;
  let below = "";
  while (folder !== below) {
    found.push(...LOCKFILES.map(name => path.join(folder, name)).filter(file => existsSync(file)));
    below = folder;
    folder = path.dirname(folder);
  }

  return found;
}

/** What an installation changed. */
interface Change {
  /** The URLs of the project modules that import it. */
  importers: ReadonlySet<string>;
  /** The folders of the packages that are new. */
  packages: ReadonlySet<string>;
}

/**
 * Follows the packages the plugin imports, and notices one that is installed again.
 *
 * @param options - The project folder, whose lockfile an install writes, and what hears of the project modules that
 *   import what changed, directly or through other packages.
 * @returns `hooks` for `registerHooks` (registered after every other, so they see each resolution), `rescan`, which
 *   looks at the installations now, and `close`.
 * @example
 *   const versions = trackDependencies({ root, onChange: ids => console.log(ids) });
 *   registerHooks(versions.hooks);
 */
export function trackDependencies({ root, onChange }: { root: string; onChange: (change: Change) => void }) {
  const installations = new Map<string, string>();
  const generations = new Map<string, number>();
  /** A package's importers: other packages' folders and project modules' URLs. */
  const importersOf = new Map<string, Set<string>>();
  /** What each package's bare imports resolved to, to notice a link that now points elsewhere. */
  const resolutions = new Map<
    string,
    {
      parent: string;
      parentUrl: string;
      name: string;
      folder: string;
    }
  >();
  /** Where an import that Node still answers with an old installation goes instead. */
  const redirects = new Map<string, string>();
  const watched = new Set<string>();
  const requireCache = createRequire(import.meta.url).cache;
  let timer: NodeJS.Timeout | undefined;

  function rescan() {
    const changed = new Set<string>();
    for (const [folder, installation] of installations) {
      const current = installationOf(folder);
      const isNew = current !== undefined && current !== installation;
      if (isNew) {
        installations.set(folder, current);
        changed.add(folder);
      }
    }

    for (const [key, { parent, parentUrl, name, folder }] of resolutions) {
      const current = folderFrom({
        name,
        parentUrl
      });
      const isMoved = current !== undefined && current !== folder;
      if (isMoved) {
        resolutions.set(key, {
          parent,
          parentUrl,
          name,
          folder: current
        });
        redirects.set(key, current);
        changed.add(parent);
      }
    }

    // What imports a changed package holds its old exports, so it is loaded again too
    const projectImporters = new Set<string>();
    const queue = [...changed];
    for (const folder of queue) {
      for (const importer of importersOf.get(folder) ?? []) {
        if (importer.includes(VERSION_QUERY)) {
          projectImporters.add(importer);
        } else if (!changed.has(importer)) {
          changed.add(importer);
          queue.push(importer);
        }
      }
    }

    if (changed.size === 0) {
      return;
    }

    for (const folder of changed) {
      generations.set(folder, (generations.get(folder) ?? 0) + 1);
    }

    // CommonJS is kept by file name, which no query changes
    for (const file of Object.keys(requireCache)) {
      const folder = packageFolderOf(pathToFileURL(file).href);
      if (folder !== undefined && changed.has(folder)) {
        delete requireCache[file];
      }
    }

    onChange({
      importers: projectImporters,
      packages: changed
    });
  }

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(rescan, QUIET_MILLISECONDS);
  }

  function watch(file: string) {
    if (watched.has(file)) {
      return;
    }

    watched.add(file);
    // Polled: a watch of the folder would keep Windows from letting an install replace it
    watchFile(
      file,
      {
        interval: POLL_MILLISECONDS,
        persistent: false
      },
      schedule
    );
  }

  function note({ specifier, parentUrl, folder }: { specifier: string; parentUrl: string; folder: string }) {
    if (!installations.has(folder)) {
      installations.set(folder, installationOf(folder) ?? "");
      watch(path.join(folder, MANIFEST));
    }

    const isProject = parentUrl.includes(VERSION_QUERY);
    const parent = isProject ? parentUrl : packageFolderOf(parentUrl);
    if (parent === undefined || parent === folder) {
      return;
    }

    const importers = importersOf.get(folder) ?? new Set();
    importersOf.set(folder, importers.add(parent));
    const name = nameOf(specifier);
    if (!isProject && name !== undefined) {
      const key = keyOf({
        parent,
        name
      });
      resolutions.set(key, {
        parent,
        parentUrl,
        name,
        folder
      });
    }
  }

  for (const lockfile of lockfilesAbove(root)) {
    watch(lockfile);
  }

  const hooks: RegisterHooksOptions = {
    resolve(specifier, context, nextResolve) {
      let resolved = nextResolve(specifier, context);
      let folder = packageFolderOf(resolved.url);
      if (folder === undefined) {
        return resolved;
      }

      const parentFolder = context.parentURL === undefined ? undefined : packageFolderOf(context.parentURL);
      const target = redirects.get(
        keyOf({
          parent: parentFolder,
          name: nameOf(specifier)
        })
      );
      if (target !== undefined && target !== folder) {
        resolved = {
          ...resolved,
          url: moved({
            url: resolved.url,
            from: folder,
            folder: target
          })
        };
        folder = target;
      }

      if (context.parentURL !== undefined) {
        note({
          specifier,
          parentUrl: context.parentURL,
          folder
        });
      }

      const generation = generations.get(folder);
      const isAsWritten =
        generation === undefined || context.conditions.includes("require") || resolved.url.includes("?");
      return isAsWritten
        ? resolved
        : {
            ...resolved,
            url: `${resolved.url}${DEPENDENCY_QUERY}${generation}`
          };
    }
  };

  return {
    hooks,
    rescan,
    close() {
      clearTimeout(timer);
      for (const file of watched) {
        unwatchFile(file);
      }
    }
  };
}
