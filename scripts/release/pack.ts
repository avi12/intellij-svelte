// `bun run release:pack` writes a release into `release/`: the package's tarball, to publish with `npm publish`, and in
// `release/assets/` the archive of developer binaries of every target CI packed, to upload to the GitHub release first.
// The package carries `binaries.json`, their checksums, so npm's provenance covers what the install downloads.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";
import { BINARIES_MANIFEST } from "#src/native-addon/building/prebuilt.js";

import { ARCHIVE_DIRECTORY, binariesManifest, packageVersion, releaseFiles } from "./layout.ts";
import { missingRelease } from "./prebuilt.ts";

const OUTPUT = "release";

const ASSETS = "assets";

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
  mkdirSync(path.join(output, ASSETS), { recursive: true });
  for (const file of releaseFiles(version).filter(name => name.startsWith(ARCHIVE_DIRECTORY))) {
    copyFileSync(path.join(WORKSPACE, file), path.join(output, ASSETS, path.basename(file)));
  }

  writeFileSync(
    path.join(WORKSPACE, BINARIES_MANIFEST),
    `${JSON.stringify(
      binariesManifest({
        directory: WORKSPACE,
        version
      }),
      null,
      2
    )}
`
  );
  copyFileSync(path.join(WORKSPACE, BINARIES_MANIFEST), path.join(output, ASSETS, BINARIES_MANIFEST));
  run(["run", "build"]);
  run(["pm", "pack", "--destination", output]);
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
    throw new Error(
      "publish the tarball of `bun run release:pack`: this folder has no binaries.json, so its install would fetch nothing"
    );
  }

  pack();
}

if (import.meta.main) {
  main();
}
