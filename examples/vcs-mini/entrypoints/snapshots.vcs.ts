import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";

import { defineSourceControl } from "intellij-svelte/entrypoints";
import type { VcsChange, VcsCommitChange, VcsRevision } from "intellij-svelte/entrypoints";
import { VcsStatus } from "intellij-svelte/enums";

// A folder with `.snapshots` in it is a repository: `base` mirrors the files as of the last commit, and `log.json`
// keeps each commit with the files it wrote. Make one with `mkdir .snapshots`.
const MARKER = ".snapshots";
const SKIPPED = new Set([MARKER, ".git", ".idea", "node_modules"]);

type Commit = VcsRevision & { readonly files: Readonly<Record<string, string | null>> };

function nameOf({ root, path }: { root: string; path: string }) {
  return relative(root, path).replaceAll("\\", "/");
}

function baseFolder(root: string) {
  return join(root, MARKER, "base");
}

function basePath({ root, path }: { root: string; path: string }) {
  return join(baseFolder(root), relative(root, path));
}

function logPath(root: string) {
  return join(root, MARKER, "log.json");
}

async function filesUnder(folder: string) {
  const found: string[] = [];
  if (!existsSync(folder)) {
    return found;
  }

  const entries = await readdir(folder, { withFileTypes: true });
  for (const entry of entries.filter(({ name }) => !SKIPPED.has(name))) {
    const path = join(folder, entry.name);
    found.push(...(entry.isDirectory() ? await filesUnder(path) : [path]));
  }

  return found;
}

async function readLog(root: string) {
  if (!existsSync(logPath(root))) {
    return [];
  }

  const log: Commit[] = JSON.parse(await readFile(logPath(root), "utf8"));
  return log;
}

async function statusOf({ root, path }: { root: string; path: string }) {
  const before = basePath({
    root,
    path
  });
  if (!existsSync(before)) {
    return VcsStatus.ADDED;
  }

  const isSame = (await readFile(path)).equals(await readFile(before));
  return isSame ? undefined : VcsStatus.MODIFIED;
}

async function changes(root: string) {
  const present = await filesUnder(root);
  const edited = await Promise.all(
    present.map(async path => {
      const status = await statusOf({
        root,
        path
      });
      return status === undefined
        ? []
        : [
            {
              path,
              status
            }
          ];
    })
  );
  const deleted: VcsChange[] = (await filesUnder(baseFolder(root)))
    .map(path => join(root, relative(baseFolder(root), path)))
    .filter(path => !existsSync(path))
    .map(path => ({
      path,
      status: VcsStatus.DELETED
    }));
  return [...edited.flat(), ...deleted];
}

async function store({ path, root, status, previousPath }: VcsCommitChange) {
  if (previousPath !== undefined) {
    await rm(
      basePath({
        root,
        path: previousPath
      }),
      { force: true }
    );
  }

  const target = basePath({
    root,
    path
  });
  if (status === VcsStatus.DELETED) {
    await rm(target, { force: true });
    return [
      nameOf({
        root,
        path
      }),
      null
    ] as const;
  }

  await mkdir(dirname(target), { recursive: true });
  await copyFile(path, target);
  return [
    nameOf({
      root,
      path
    }),
    await readFile(path, "utf8")
  ] as const;
}

export default defineSourceControl({
  name: "Snapshots",
  rootMarker: MARKER,
  changes,
  async contentBefore(path, root) {
    const before = basePath({
      root,
      path
    });
    return existsSync(before) ? readFile(before, "utf8") : null;
  },
  async commit(committed, message) {
    for (const root of new Set(committed.map(change => change.root))) {
      const files = await Promise.all(committed.filter(change => change.root === root).map(store));
      const log = await readLog(root);
      const next: Commit = {
        revision: String(log.length + 1),
        author: process.env["USERNAME"] ?? process.env["USER"] ?? "unknown",
        time: Date.now(),
        message,
        files: Object.fromEntries(files)
      };
      await writeFile(logPath(root), JSON.stringify([...log, next], null, 2));
    }
  },
  async history(path, root) {
    const name = nameOf({
      root,
      path
    });
    return (await readLog(root))
      .filter(({ files }) => name in files)
      .map(({ files, ...revision }) => ({
        ...revision,
        content: files[name] ?? undefined
      }))
      .toReversed();
  }
});
