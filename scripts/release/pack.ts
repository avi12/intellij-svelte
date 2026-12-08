// `bun run release:pack` writes every tarball of a release into `release/`, to publish with `npm publish`: the platform
// packages CI packed, then the package itself, which names them as optional dependencies only while it is packed (the
// repository's own install must not look for packages of a version that is not published yet).
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";
import { platformPackageName } from "#src/native-addon/building/prebuilt.js";
import { ADDON_TARGETS } from "#src/native-addon/platform.js";

import { packageVersion, releaseFiles, TARBALL_DIRECTORY } from "./layout.ts";
import { missingRelease } from "./prebuilt.ts";

const OUTPUT = "release";

/**
 * The package's manifest as published: with every platform package of its own version as an optional dependency.
 *
 * @example
 *   const published = publishedManifest({ manifest: readFileSync("package.json", "utf8"), version: "0.1.0" });
 */
export function publishedManifest({ manifest, version }: { manifest: string; version: string }) {
  const parsed: unknown = JSON.parse(manifest);
  const optionalDependencies = Object.fromEntries(ADDON_TARGETS.map(target => [platformPackageName(target), version]));
  return `${JSON.stringify(Object.assign({}, parsed, { optionalDependencies }), null, 2)}\n`;
}

function run(args: string[]) {
  execFileSync("bun", args, {
    cwd: WORKSPACE,
    stdio: "inherit"
  });
}

function pack() {
  const version = packageVersion();
  const missing = missingRelease({
    directory: WORKSPACE,
    version
  });
  if (missing.length > 0) {
    throw new Error(`the release lacks ${missing.join(", ")}: run \`bun run release:prebuilt\``);
  }

  const output = path.join(WORKSPACE, OUTPUT);
  rmSync(output, {
    recursive: true,
    force: true
  });
  mkdirSync(output);
  for (const file of releaseFiles(version).filter(name => name.startsWith(TARBALL_DIRECTORY))) {
    copyFileSync(path.join(WORKSPACE, file), path.join(output, path.basename(file)));
  }

  run(["run", "build"]);
  const manifestFile = path.join(WORKSPACE, "package.json");
  const manifest = readFileSync(manifestFile, "utf8");
  writeFileSync(
    manifestFile,
    publishedManifest({
      manifest,
      version
    })
  );
  try {
    run(["pm", "pack", "--destination", output]);
  } finally {
    writeFileSync(manifestFile, manifest);
  }
}

function main() {
  const { values } = parseArgs({
    options: {
      refuse: {
        type: "boolean"
      }
    }
  });
  if (values.refuse) {
    throw new Error("publish the tarballs of `bun run release:pack`: publishing this folder names no platform package");
  }

  pack();
}

if (import.meta.main) {
  main();
}
