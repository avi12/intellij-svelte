// What an incremental build must redo: the files that changed or went since the last build that succeeded.

import { createHash } from "node:crypto";
import { glob, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { z } from "zod";

import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";

const stampsSchema = z.record(z.string(), z.string());

/** Which files an incremental build watches. */
export interface ChangedFilesOptions {
  /** The folder of the project. */
  readonly cwd: string;
  /** Globs relative to `cwd`, like `"src/**\/*.proto"`. */
  readonly include: string | readonly string[];
  /** Where the last build is remembered; a file in the temporary folder, one per `cwd` and `include`, by default. */
  readonly stateFile?: string;
}

async function readStamps(stateFile: string) {
  try {
    return stampsSchema.parse(JSON.parse(await readFile(stateFile, "utf8")));
  } catch {
    // No build yet, or a state that cannot be read: everything is built again
    return {};
  }
}

/**
 * The files that changed or were removed since `commit` was last called, for a build step that redoes only those,
 * as JetBrains' external builders (JPS) do. Use it in the `run` of `defineBuildSystem`, which Build Project runs.
 *
 * @example
 * const { changed, removed, commit } = await changedFiles({ cwd: projectPath, include: "src/**\/*.proto" });
 * await compile(changed);
 * await commit(); // left out when the build fails, so the files stay changed
 * @param options - The folder and the files in it.
 * @returns The absolute paths that changed and were removed, and `commit`, which remembers them as built.
 */
export async function changedFiles({ cwd, include, stateFile }: ChangedFilesOptions) {
  const patterns = typeof include === "string" ? [include] : [...include];
  const key = createHash("sha256")
    .update(JSON.stringify([path.resolve(cwd), patterns]))
    .digest("hex");
  const state = stateFile ?? path.join(tmpdir(), PACKAGE_NAME, "builds", `${key}.json`);
  const before = await readStamps(state);
  const now: Record<string, string> = {};
  for await (const file of glob(patterns, { cwd })) {
    const absolute = path.resolve(cwd, file);
    const status = await stat(absolute);
    if (status.isFile()) {
      now[absolute] = `${status.mtimeMs}:${status.size}`;
    }
  }

  return {
    changed: Object.keys(now).filter(file => before[file] !== now[file]),
    removed: Object.keys(before).filter(file => !Object.hasOwn(now, file)),
    async commit() {
      await mkdir(path.dirname(state), { recursive: true });
      await writeFile(state, JSON.stringify(now));
    }
  };
}
