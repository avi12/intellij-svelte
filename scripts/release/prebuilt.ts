// The addons a release ships in `native/prebuilt/`, which CI builds (.github/workflows/native-addons.yml):
// `bun run release:prebuilt` fetches those of the checked-out commit with the GitHub CLI, and `--check`, which
// publishing runs, only says what is missing.
import { execFileSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { z } from "zod";

import { WORKSPACE } from "#src/dev/native/binary.js";
import { Addon, ADDON_TARGETS, addonTargetFileName, PREBUILT_DIRECTORY } from "#src/native-addon/platform.js";

const DIRECTORY = path.join(WORKSPACE, PREBUILT_DIRECTORY);
const WORKFLOW = "native-addons.yml";
const ARTIFACT = "native-prebuilt";
const runsSchema = z.array(z.object({ databaseId: z.number() }));

/**
 * The addon files `directory` lacks: every addon for every target.
 *
 * @example
 *   const missing = missingPrebuilt("native/prebuilt");
 */
export function missingPrebuilt(directory: string) {
  return Object.values(Addon)
    .flatMap(addon =>
      ADDON_TARGETS.map(target =>
        addonTargetFileName({
          addon,
          target
        })
      )
    )
    .filter(name => !existsSync(path.join(directory, name)));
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

  // An addon of an earlier commit must not stay behind
  rmSync(DIRECTORY, {
    recursive: true,
    force: true
  });
  execFileSync("gh", ["run", "download", String(run.databaseId), "--name", ARTIFACT, "--dir", DIRECTORY], {
    stdio: "inherit"
  });
}

function main() {
  const { values } = parseArgs({
    options: {
      check: {
        type: "boolean"
      }
    }
  });
  if (!values.check) {
    fetchPrebuilt();
  }

  const missing = missingPrebuilt(DIRECTORY);
  if (missing.length > 0) {
    throw new Error(`${DIRECTORY} lacks ${missing.join(", ")}: run \`bun run release:prebuilt\``);
  }
}

if (import.meta.main) {
  main();
}
