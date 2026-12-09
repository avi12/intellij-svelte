import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { statSignatures, walkFiles } from "./walk.ts";

/** Bumped when what the key covers changes, so no earlier key is taken for a current one. */
/** Between the parts of what is hashed, so two neighbours never run into one name. */
const SEPARATOR = "␟";
const KEY_VERSION = 1;
const MAX_PROJECT_FILES = 5000;
const MAX_FRAMEWORK_FILES = 20_000;
const LOCK_FILES = ["bun.lock", "bun.lockb", "package-lock.json", "pnpm-lock.yaml", "yarn.lock", "package.json"];
/** What `prepare` never reads from the project, whatever the depth: installed packages, history and its own output. */
const PROJECT_IGNORED: ReadonlySet<string> = new Set(["node_modules", ".git", ".intellij-svelte"]);
const FRAMEWORK_IGNORED: ReadonlySet<string> = new Set(["node_modules", "build", ".gradle", ".kotlin", "app"]);
/** What the framework is made of, relative to its folder: the CLI's code, its build, the host and the metadata tool. */
const FRAMEWORK_FOLDERS = ["src", "dist", "host", "tooling/metadata"];
/** The built addons and tools, which the plugin loads and the dev loop runs, beside the cargo folder's many files. */
const FRAMEWORK_BINARIES = "target/release";
const BINARY_EXTENSIONS: ReadonlySet<string> = new Set([".node", ".dll", ".exe", ".so", ".dylib"]);
/** The environment the toolchain reads, which a build can differ by. */
const ENVIRONMENT = ["JAVA_HOME", "INTELLIJ_SVELTE_IDE_HOME", "NODE_ENV"];
const FRAMEWORK_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

function hashContents(
  files: readonly {
    relative: string;
    absolute: string;
  }[]
) {
  const hash = createHash("sha256");
  for (const { relative, absolute } of files) {
    hash.update(relative).update("\0").update(readFileSync(absolute)).update("\0");
  }

  return hash.digest("hex");
}

async function hashSignatures(
  files: readonly {
    relative: string;
    absolute: string;
  }[]
) {
  const signatures = await statSignatures(files);
  const hash = createHash("sha256");
  for (const [index, { relative }] of files.entries()) {
    hash.update(`${relative}${SEPARATOR}${signatures[index]}${SEPARATOR}`);
  }
  return hash.digest("hex");
}

/** The nearest lock file and `package.json` above the project: what decides the packages its code imports. */
function packageFiles(root: string) {
  const found: {
    relative: string;
    absolute: string;
  }[] = [];
  let folder = path.resolve(root);
  for (;;) {
    for (const name of LOCK_FILES) {
      const absolute = path.join(folder, name);
      if (existsSync(absolute)) {
        found.push({
          relative: `${path.relative(root, absolute)}`,
          absolute
        });
      }
    }

    const parent = path.dirname(folder);
    // The first folder with a lock file ends the climb: that is the workspace's root
    const isWorkspaceRoot = LOCK_FILES.slice(0, -1).some(name => existsSync(path.join(folder, name)));
    const isTop = parent === folder;
    if (isTop || isWorkspaceRoot) {
      return found;
    }

    folder = parent;
  }
}

async function frameworkSignature() {
  const files = [
    {
      relative: "package.json",
      absolute: path.join(FRAMEWORK_ROOT, "package.json")
    },
    ...FRAMEWORK_FOLDERS.flatMap(folder =>
      (
        walkFiles({
          folder: path.join(FRAMEWORK_ROOT, folder),
          ignored: FRAMEWORK_IGNORED,
          maxFiles: MAX_FRAMEWORK_FILES
        }) ?? []
      ).map(file => ({
        relative: `${folder}/${file.relative}`,
        absolute: file.absolute
      }))
    ),
    ...(
      walkFiles({
        folder: path.join(FRAMEWORK_ROOT, FRAMEWORK_BINARIES),
        ignored: new Set(["deps", "build", "incremental", ".fingerprint", "examples"]),
        maxFiles: MAX_FRAMEWORK_FILES
      }) ?? []
    )
      .filter(file => BINARY_EXTENSIONS.has(path.extname(file.relative)))
      .map(file => ({
        relative: `${FRAMEWORK_BINARIES}/${file.relative}`,
        absolute: file.absolute
      }))
  ];
  return await hashSignatures(files);
}

/**
 * The hash of everything `prepare` reads, so an equal hash means the same host project would be written: the
 * command line, the plugin's own files by content, the folders it declared besides, the lock files above it, the IDE,
 * the toolchain's environment, and the framework (its sources, build, host and addons) by size and time of write. It
 * is none when an input is too big to read cheaply, which means the project cannot be vouched for.
 *
 * @param options - The plugin folder, the command and its flags as given, the IDE's folder and build, and the extra
 *   folders an earlier prepare reported.
 * @returns The hash, or `undefined` for no skipping.
 * @example
 *   const key = computePrepareKey({ root, flags: { command: "prepare", dev: true }, ide: undefined, watched: [] });
 */
export async function computePrepareKey({
  root,
  flags,
  ide,
  watched
}: {
  root: string;
  flags: Readonly<Record<string, unknown>>;
  ide:
    | {
        home: string;
        build: string;
      }
    | undefined;
  watched: readonly string[];
}) {
  const project = walkFiles({
    folder: root,
    ignored: PROJECT_IGNORED,
    maxFiles: MAX_PROJECT_FILES
  });
  if (project === undefined) {
    return undefined;
  }

  const watchedHashes: Record<string, string | null> = {};
  for (const folder of watched) {
    if (!existsSync(folder)) {
      watchedHashes[folder] = null;
      continue;
    }

    const files = walkFiles({
      folder,
      ignored: PROJECT_IGNORED,
      maxFiles: MAX_PROJECT_FILES
    });
    if (files === undefined) {
      return undefined;
    }

    watchedHashes[folder] = hashContents(files);
  }

  const parts = {
    version: KEY_VERSION,
    root: path.resolve(root),
    flags: Object.fromEntries(Object.entries(flags).toSorted(([first], [second]) => (first < second ? -1 : 1))),
    ide: ide ?? null,
    environment: ENVIRONMENT.map(name => process.env[name] ?? null),
    runtime: `${process.version} ${process.platform} ${process.arch}`,
    project: hashContents(project),
    packages: hashContents(packageFiles(root)),
    watched: watchedHashes,
    framework: await frameworkSignature()
  };
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}
