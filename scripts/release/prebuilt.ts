// What CI (.github/workflows/native-addons.yml) built of the checked-out commit: the runtime addons of
// `native/prebuilt/` and each target's archive of developer binaries in `native/archives/`. `bun run release:prebuilt` fetches them with the
// GitHub CLI.
import { execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { WORKSPACE } from "#src/dev/native/processes/binary.js";
import { PREBUILT_DIRECTORY } from "#src/native-addon/platform.js";

import { ARCHIVE_DIRECTORY, packageVersion, releaseFiles } from "./layout.ts";

const WORKFLOW = "native-addons.yml";
const ARTIFACT = "native-release";
const runsSchema = z.array(z.object({ databaseId: z.number() }));

/**
 * The files of a release that `directory`, a copy of the package's folder, lacks.
 *
 * @example
 *   const missing = missingRelease({ directory: WORKSPACE, version: "0.1.0" });
 */
export function missingRelease({ directory, version }: { directory: string; version: string }) {
  return releaseFiles(version).filter(file => !existsSync(path.join(directory, file)));
}

function output({ command, args }: { command: string; args: string[] }) {
  return execFileSync(command, args, { encoding: "utf8" }).trim();
}

function fetchPrebuilt() {
  const commit = output({
    command: "git",
    args: ["rev-parse", "HEAD"]
  });
  const listed: unknown = JSON.parse(
    output({
      command: "gh",
      args: ["run", "list", "--workflow", WORKFLOW, "--commit", commit, "--status", "success", "--json", "databaseId"]
    })
  );
  const [run] = runsSchema.parse(listed);
  if (run === undefined) {
    throw new Error(`no successful ${WORKFLOW} run of ${commit}: run it with \`gh workflow run ${WORKFLOW}\``);
  }

  // A file of an earlier commit must not stay behind
  for (const folder of [PREBUILT_DIRECTORY, ARCHIVE_DIRECTORY]) {
    rmSync(path.join(WORKSPACE, folder), {
      recursive: true,
      force: true
    });
  }

  execFileSync(
    "gh",
    ["run", "download", String(run.databaseId), "--name", ARTIFACT, "--dir", path.join(WORKSPACE, "native")],
    { stdio: "inherit" }
  );
}

function main() {
  fetchPrebuilt();
  const missing = missingRelease({
    directory: WORKSPACE,
    version: packageVersion()
  });
  if (missing.length > 0) {
    throw new Error(`the ${ARTIFACT} artifact lacks ${missing.join(", ")}: check its ${WORKFLOW} run`);
  }
}

if (import.meta.main) {
  main();
}
