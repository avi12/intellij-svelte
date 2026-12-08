import { existsSync, statSync, watch } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { CargoLayout } from "#src/dev/native/processes/binary.js";

/** An input a running dev server cannot apply: where it is, and what to do about a change to it. */
export interface RestartInput {
  /** A file, or a folder watched with everything under it. */
  path: string;
  /** What to do, said after the changed file's name. */
  advice: string;
}

/**
 * Says one line, once per input, when a file a running dev server cannot apply changes; nothing is reloaded or
 * restarted. A path that does not exist is left out.
 *
 * @param options - The inputs, and where the line goes.
 * @returns `stop`, to end the watching.
 * @example
 *   noticeRestartInputs({ inputs: [{ path: "scripts/dev.ts", advice: "restart `dev` to apply it" }] });
 */
export function noticeRestartInputs({
  inputs,
  say = console.log
}: {
  inputs: readonly RestartInput[];
  say?: (line: string) => void;
}) {
  const watchers = inputs
    .filter(input => existsSync(input.path))
    .map(({ path: target, advice }) => {
      const isFolder = statSync(target).isDirectory();
      // A file is watched through its folder: an editor that replaces the file would end a watch of the file itself
      const folder = isFolder ? target : path.dirname(target);
      const startedAt = Date.now();
      let isSaid = false;
      return watch(folder, { recursive: isFolder }, (_event, name) => {
        const isOther = name === null || (!isFolder && name !== path.basename(target));
        if (isSaid || isOther) {
          return;
        }

        const changed = path.join(folder, name);
        // Windows also reports reads and attribute changes, which leave the time of the last write alone
        const isUnwritten = existsSync(changed) && statSync(changed).mtimeMs < startedAt;
        if (isUnwritten) {
          return;
        }

        isSaid = true;
        say(`${changed} changed: ${advice}`);
      });
    });
  return {
    stop() {
      for (const watcher of watchers) {
        watcher.close();
      }
    }
  };
}

const LOCKFILE = "bun.lock";

/** The nearest lockfile at or above a folder: the workspace's, when the folder is a member of one. */
function lockfileOf(start: string) {
  let folder = start;
  let parent = path.dirname(folder);
  while (!existsSync(path.join(folder, LOCKFILE)) && parent !== folder) {
    folder = parent;
    parent = path.dirname(folder);
  }

  const file = path.join(folder, LOCKFILE);
  return existsSync(file) ? file : undefined;
}

function frameworkPath(relative: string) {
  return fileURLToPath(new URL(`../../../${relative}`, import.meta.url));
}

/** What `dev` cannot apply for a plugin: its dependencies, and the framework's Rust servers and build scripts. */
export function pluginRestartInputs(root: string) {
  const lockfile = lockfileOf(path.resolve(root));
  const dependencies = "dependencies apply when you stop `dev` and start it again";
  // The crates are not listed: the dev loop, `svelte-hot` and `web-hot` are each rebuilt and swapped by what runs
  // them
  // Not the addons' crates (`native/crates`): preparing rebuilds those, and the dev server swaps them in
  const nativeInputs = [CargoLayout.MANIFEST, CargoLayout.LOCK];
  return [
    ...(lockfile === undefined
      ? []
      : [
          {
            path: lockfile,
            advice: dependencies
          }
        ]),
    ...nativeInputs.map(relative => ({
      path: frameworkPath(relative),
      advice: "dependencies of the crates apply with the next edit of a crate's source"
    })),
    {
      path: frameworkPath("scripts/pack"),
      advice: "the framework's build script applies when you stop `dev` and start it again"
    }
  ];
}
