// Downloads this machine's developer binaries (the dev servers and the toolchain addon) on their first need, or now with
// `intellij-svelte fetch`, into `bin/<target>/` of the package, or `~/.intellij-svelte/bin/<version>/<target>/` when the
// package's folder is read-only. Plain Node with no dependency. Run directly, it prints the folder that holds them.
// Overrides: INTELLIJ_SVELTE_BINARY_MIRROR, a base URL that holds the release's archives, and
// INTELLIJ_SVELTE_BINARIES_DIR, a folder that already holds them (offline CI). A proxy is followed with NODE_USE_ENV_PROXY=1.
import { createHash } from "node:crypto";
import {
  accessSync,
  chmodSync,
  constants,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { gunzipSync } from "node:zlib";

const NAME = "intellij-svelte";
const RELEASES = `https://github.com/avi12/${NAME}/releases/download`;
const MANIFEST = "binaries.json";
const BINARIES = "bin";
const STAMP = ".sha256";
const EXECUTABLE = 0o755;
const BLOCK = 512;
const NAME_END = 100;
const SIZE_START = 124;
const SIZE_END = 136;
const TYPE_AT = 156;
const OCTAL = 8;
const MEGABYTE = 1_048_576;
const REGULAR_TYPES = new Set(["0", "\0"]);
const PACKAGE_DIRECTORY = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));

/** The variables that redirect the download. */
export const BinaryVariable = {
  MIRROR: "INTELLIJ_SVELTE_BINARY_MIRROR",
  DIRECTORY: "INTELLIJ_SVELTE_BINARIES_DIR",
  TARGET: "INTELLIJ_SVELTE_TARGET"
};

const ALL_TARGETS = "all";

/**
 * The targets a `--target` list names: each value may hold several, comma separated, and `all` names every one.
 *
 * @param {{ values: string[]; targets: string[] }} request - The values given and the targets the release holds.
 * @returns {string[]} The targets, each once, in the order given.
 * @throws {Error} When one is not a target of the release, naming the valid ones.
 * @example
 *   parseTargets({ values: ["linux-x64,darwin-arm64"], targets }); // ["linux-x64", "darwin-arm64"]
 */
export function parseTargets({ values, targets }) {
  const named = values
    .flatMap(value => value.split(","))
    .map(value => value.trim())
    .filter(value => value !== "");
  if (named.includes(ALL_TARGETS)) {
    return [...targets];
  }

  const unknown = named.filter(target => !targets.includes(target));
  if (unknown.length > 0) {
    throw new Error(`unknown target ${unknown.join(", ")}: the targets are ${targets.join(", ")} or ${ALL_TARGETS}`);
  }

  return [...new Set(named)];
}

/**
 * The release target of a machine, such as `linux-x64`.
 *
 * @param {{ platform: string; arch: string; isMusl?: boolean; targets: string[] }} machine - The machine and the targets the
 *   release holds.
 * @returns {string} The target.
 * @throws {Error} When the release holds none for the machine.
 * @example
 *   selectTarget({ platform: "linux", arch: "x64", targets: ["linux-x64"] }); // "linux-x64"
 */
export function selectTarget({ platform, arch, isMusl = false, targets }) {
  if (isMusl) {
    throw new Error(`${NAME} ships binaries built against glibc, not musl: build them with \`cargo build --release\``);
  }

  const target = `${platform}-${arch}`;
  if (!targets.includes(target)) {
    throw new Error(`${NAME} ships no binaries for ${target}: build them with \`cargo build --release\``);
  }

  return target;
}

/**
 * Whether the running Linux uses musl rather than glibc.
 *
 * @example
 *   const isMusl = isMuslRuntime();
 */
function isMuslRuntime() {
  if (process.platform !== "linux") {
    return false;
  }

  const report = /** @type {{ header?: { glibcVersionRuntime?: string } }} */ (process.report.getReport());
  return report.header?.glibcVersionRuntime === undefined;
}

/**
 * The files of a gzipped tar archive that are regular files, by name.
 *
 * @param {Buffer} archive - The `.tgz` bytes.
 * @returns {Map<string, Buffer>} Each file's bytes.
 * @example
 *   const files = untar(readFileSync("linux-x64.tgz"));
 */
export function untar(archive) {
  const tar = gunzipSync(archive);
  const files = new Map();
  let offset = 0;
  while (offset + BLOCK <= tar.length && tar[offset] !== 0) {
    const header = tar.subarray(offset, offset + BLOCK);
    const name = header.toString("utf8", 0, NAME_END).replace(/\0.*$/su, "").replace(/^\.\//u, "");
    const size = Number.parseInt(
      header.toString("utf8", SIZE_START, SIZE_END).replace(/\0.*$/su, "").trim() || "0",
      OCTAL
    );
    const body = offset + BLOCK;
    const type = header.toString("utf8", TYPE_AT, TYPE_AT + 1);
    const isFlatFile = REGULAR_TYPES.has(type) && name !== "" && path.basename(name) === name && name !== "..";
    if (isFlatFile) {
      files.set(name, tar.subarray(body, body + size));
    }

    offset = body + Math.ceil(size / BLOCK) * BLOCK;
  }

  return files;
}

/**
 * The folder that holds a target's binaries: the package's own `bin/<target>/` when it can be written, else one in the
 * user's home.
 *
 * @param {{ packageDirectory: string; version: string; target: string; home?: string }} where - The package, its version
 *   and the target.
 * @returns {string} The folder.
 * @example
 *   const folder = binariesDirectory({ packageDirectory, version: "0.1.0", target: "linux-x64" });
 */
export function binariesDirectory({ packageDirectory, version, target, home = homedir() }) {
  const own = path.join(packageDirectory, BINARIES, target);
  try {
    mkdirSync(path.dirname(own), { recursive: true });
    accessSync(path.dirname(own), constants.W_OK);
    return own;
  } catch {
    return path.join(home, `.${NAME}`, BINARIES, version, target);
  }
}

async function download({ asset, version, env }) {
  const folder = env[BinaryVariable.DIRECTORY];
  if (folder) {
    return readFileSync(path.join(folder, asset.file));
  }

  const base = (env[BinaryVariable.MIRROR] || `${RELEASES}/v${version}`).replace(/\/+$/u, "");
  const response = await fetch(`${base}/${asset.file}`);
  if (!response.ok) {
    throw new Error(`${base}/${asset.file} answered ${response.status}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

/**
 * Installs the binaries of this machine's target into its {@link binariesDirectory}, unless they are there already.
 *
 * @param {{ packageDirectory?: string; env?: NodeJS.ProcessEnv; platform?: string; arch?: string; isMusl?: boolean;
 *   home?: string; target?: string; log?: (line: string) => void }} [options] - The package and machine, this one by
 *   default; `target` (else INTELLIJ_SVELTE_TARGET) installs another platform's binaries.
 * @returns {Promise<{ target: string; directory: string; isInstalled: boolean } | undefined>} The target, the folder
 *   that holds it and whether it downloaded it now, or
 *   `undefined` in a clone of the repository, which has no `binaries.json` and builds with cargo.
 * @throws {Error} When the download fails or its checksum differs.
 * @example
 *   await installBinaries();
 */
export async function installBinaries({
  packageDirectory = PACKAGE_DIRECTORY,
  env = process.env,
  platform = process.platform,
  arch = process.arch,
  isMusl = isMuslRuntime(),
  home = homedir(),
  target: requested = env[BinaryVariable.TARGET] || undefined,
  log = line => console.error(line)
} = {}) {
  const manifestFile = path.join(packageDirectory, MANIFEST);
  if (!existsSync(manifestFile)) {
    return;
  }

  /** @type {{ version: string; assets: Record<string, { file: string; sha256: string; size: number }> }} */
  const { version, assets } = JSON.parse(readFileSync(manifestFile, "utf8"));
  const targets = Object.keys(assets);
  const [target = ""] =
    requested === undefined
      ? [
          selectTarget({
            platform,
            arch,
            isMusl,
            targets
          })
        ]
      : parseTargets({
          values: [requested],
          targets
        });
  const asset = assets[target];
  const directory = binariesDirectory({
    packageDirectory,
    version,
    target,
    home
  });
  const stamp = path.join(directory, STAMP);
  if (existsSync(stamp) && readFileSync(stamp, "utf8") === asset.sha256) {
    return {
      target,
      directory,
      isInstalled: false
    };
  }

  log(`${NAME}: fetching the ${target} binaries (${(asset.size / MEGABYTE).toFixed(1)} MB)`);
  const archive = await download({
    asset,
    version,
    env
  });
  const sha256 = createHash("sha256").update(archive).digest("hex");
  if (sha256 !== asset.sha256) {
    throw new Error(`${asset.file} has checksum ${sha256}, not the ${asset.sha256} of binaries.json: refused`);
  }

  const temporary = `${directory}.${process.pid}.tmp`;
  rmSync(temporary, {
    recursive: true,
    force: true
  });
  try {
    mkdirSync(temporary, { recursive: true });
    for (const [name, bytes] of untar(archive)) {
      const file = path.join(temporary, name);
      writeFileSync(file, bytes);
      chmodSync(file, EXECUTABLE);
    }

    writeFileSync(path.join(temporary, STAMP), sha256);
    rmSync(directory, {
      recursive: true,
      force: true
    });
    renameSync(temporary, directory);
  } finally {
    rmSync(temporary, {
      recursive: true,
      force: true
    });
  }

  return {
    target,
    directory,
    isInstalled: true
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      target: {
        type: "string",
        multiple: true
      }
    }
  });
  const manifestFile = path.join(PACKAGE_DIRECTORY, MANIFEST);
  const requested = values.target ?? [];
  const isMachineTarget = requested.length === 0 || !existsSync(manifestFile);
  const targets = isMachineTarget
    ? [undefined]
    : parseTargets({
        values: requested,
        targets: Object.keys(JSON.parse(readFileSync(manifestFile, "utf8")).assets)
      });
  for (const target of targets) {
    const installed = await installBinaries(target === undefined ? {} : { target });
    if (installed !== undefined) {
      console.log(installed.directory);
    }
  }
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`${NAME}: the developer binaries could not be fetched: ${reason}`);
    process.exitCode = 1;
  }
}
