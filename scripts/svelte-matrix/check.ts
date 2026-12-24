import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { bundledReadingUsing } from "#src/vite/javascript/checked-using.js";
import { isPatchedRuntime, patchSvelteRuntime } from "#src/vite/runtime-patch.js";

// `bun run check:svelte-matrix`: the runtime patches and the state-swap tests, on the oldest supported Svelte and on
// the installed one. The oldest is installed into a temporary folder, so the repository's dependencies stay as they are.

const ROOT = path.join(import.meta.dirname, "..", "..");
/** The name `src/vite/svelte-resolve.ts` reads; `resolvesInto` fails when the two differ. */
const SVELTE_ROOT_ENV = "INTELLIJ_SVELTE_SVELTE_ROOT";
const REGISTER = ["--import", "./scripts/test/register.ts"];
const STATE_SWAP_TESTS = "src/dev/state/*.test.ts";
/** Compiles a component that holds `using` with the compiler of a folder. */
const USING_PROGRAM = "scripts/svelte-matrix/compile-using.ts";
const INSTALL_ATTEMPTS = 3;
const REMOVE_RETRIES = 5;
const PEER_RANGE_SEPARATOR = " - ";

const manifestSchema = z.object({
  version: z.string(),
  peerDependencies: z
    .object({
      svelte: z.string().includes(PEER_RANGE_SEPARATOR)
    })
    .optional()
});

function manifestOf(folder: string) {
  return manifestSchema.parse(JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")));
}

function floorVersion() {
  const range = manifestOf(ROOT).peerDependencies?.svelte;
  const [floor] = range?.split(PEER_RANGE_SEPARATOR) ?? [];
  if (!floor) {
    throw new Error('package.json: peerDependencies.svelte has to be a range such as "5.0.0 - 5.1.0"');
  }

  return floor;
}

function installInto({ folder, version }: { folder: string; version: string }) {
  writeFileSync(
    path.join(folder, "package.json"),
    JSON.stringify({
      private: true,
      dependencies: {
        svelte: version
      }
    })
  );
  // The registry is the one input outside the repository, so a dropped connection is tried again
  for (let attempt = 1; attempt <= INSTALL_ATTEMPTS; attempt += 1) {
    const { status } = spawnSync("bun", ["install"], {
      cwd: folder,
      stdio: "inherit"
    });
    if (status === 0) {
      return;
    }
  }

  throw new Error(`bun install of svelte@${version} failed ${INSTALL_ATTEMPTS} times in ${folder}`);
}

/** Whether both compilers of an installation read `using`: the one a build imports, and the one `svelte-check` loads. */
function usingFailures({ svelteFolder, version }: { svelteFolder: string; version: string }) {
  const { status, stderr } = spawnSync(process.execPath, [...REGISTER, USING_PROGRAM, svelteFolder], {
    cwd: ROOT,
    encoding: "utf8"
  });
  const bundled = readFileSync(path.join(svelteFolder, "compiler", "index.js"), "utf8");
  return [
    ...(status === 0 ? [] : [`Svelte ${version} does not compile \`using\` (src/vite/javascript/using.ts): ${stderr}`]),
    ...(bundledReadingUsing(bundled) === bundled
      ? [`Svelte ${version}: src/vite/javascript/checked-using.ts finds no parser to change in compiler/index.js`]
      : [])
  ];
}

/** Applies the patches to every file of one installation that has them. */
function patchAll(svelteFolder: string) {
  const source = path.join(svelteFolder, "src");
  const files = readdirSync(source, {
    recursive: true,
    encoding: "utf8"
  }).filter(file => isPatchedRuntime(path.join(source, file)));
  const failures = files.flatMap(file => {
    const filename = path.join(source, file);
    try {
      patchSvelteRuntime({
        filename,
        source: readFileSync(filename, "utf8")
      });
      return [];
    } catch (error) {
      return [error instanceof Error ? error.message : String(error)];
    }
  });
  return {
    files: files.map(file => file.replaceAll(path.sep, "/")),
    failures
  };
}

/** A patched file only one of the two releases has was moved or renamed, so its edits would be skipped in silence. */
function missingFiles({ files, others, version }: { files: string[]; others: string[]; version: string }) {
  return others
    .filter(file => !files.includes(file))
    .map(file => `Svelte ${version} has no src/${file}, which src/vite/runtime-patch.ts edits`);
}

function resolvesInto({ folder, env }: { folder: string; env: NodeJS.ProcessEnv }) {
  const script = 'process.stdout.write(import.meta.resolve("svelte"))';
  const { stdout } = spawnSync(process.execPath, [...REGISTER, "--input-type=module", "--eval", script], {
    cwd: ROOT,
    env,
    encoding: "utf8"
  });
  return stdout.startsWith(`${pathToFileURL(folder).href}/`);
}

function testFailures({ svelteRoot, version }: { svelteRoot: string; version: string }) {
  const env = {
    ...process.env,
    [SVELTE_ROOT_ENV]: svelteRoot
  };
  const isResolved = resolvesInto({
    folder: path.join(svelteRoot, "node_modules", "svelte"),
    env
  });
  if (!isResolved) {
    return [`The tests would not load Svelte ${version} from ${svelteRoot}: check ${SVELTE_ROOT_ENV}`];
  }

  console.log(`\nState-swap tests on Svelte ${version}`);
  const { status } = spawnSync(process.execPath, [...REGISTER, "--test", STATE_SWAP_TESTS], {
    cwd: ROOT,
    env,
    stdio: "inherit"
  });
  return status === 0 ? [] : [`The state-swap tests (${STATE_SWAP_TESTS}) fail on Svelte ${version}`];
}

function check(floorRoot: string) {
  const floor = floorVersion();
  installInto({
    folder: floorRoot,
    version: floor
  });
  const installedFolder = path.join(ROOT, "node_modules", "svelte");
  const installed = manifestOf(installedFolder).version;
  const oldest = patchAll(path.join(floorRoot, "node_modules", "svelte"));
  const current = patchAll(installedFolder);
  return [
    ...usingFailures({
      svelteFolder: path.join(floorRoot, "node_modules", "svelte"),
      version: floor
    }),
    ...usingFailures({
      svelteFolder: installedFolder,
      version: installed
    }),
    ...oldest.failures,
    ...current.failures,
    ...missingFiles({
      files: oldest.files,
      others: current.files,
      version: floor
    }),
    ...missingFiles({
      files: current.files,
      others: oldest.files,
      version: installed
    }),
    ...testFailures({
      svelteRoot: floorRoot,
      version: floor
    }),
    ...testFailures({
      svelteRoot: ROOT,
      version: installed
    })
  ];
}

// The real path: Node resolves modules to it, and the temporary folder may be reached through a short name or a link
const floorRoot = realpathSync.native(mkdtempSync(path.join(tmpdir(), "svelte-matrix-")));
try {
  const failures = check(floorRoot);
  for (const failure of failures) {
    console.error(failure);
  }

  process.exitCode = failures.length > 0 ? 1 : 0;
} finally {
  // A just-run test process may still hold a file of the folder on Windows, which a retry outlasts
  rmSync(floorRoot, {
    recursive: true,
    force: true,
    maxRetries: REMOVE_RETRIES
  });
}
