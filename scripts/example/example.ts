// `bun run example <name | plugin folder> [--dry-run] [dev options]`: a plugin under development in your own IDE,
// building what it needs first. The dev options are those of `intellij-svelte dev` (--sandbox, --ide, --open, --attach).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { resolveIdeHome } from "#src/pipeline/environment/ide-home.js";

import { planExample } from "./plan.ts";

const DRY_RUN_FLAG = "--dry-run";
const IDE_FLAG = "--ide";
const USAGE = `bun run example <name | plugin folder> [${DRY_RUN_FLAG}] [--sandbox [--open <folder>]] [--attach <folder>] [${IDE_FLAG} <folder>]`;

function ideFlag(devArguments: string[]) {
  const index = devArguments.indexOf(IDE_FLAG);
  return index === -1 ? undefined : devArguments[index + 1];
}

function main() {
  const [plugin, ...rest] = process.argv.slice(2);
  if (plugin === undefined || plugin.startsWith("-")) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const devArguments = rest.filter(argument => argument !== DRY_RUN_FLAG);
  const steps = planExample({
    repository: fileURLToPath(new URL("../..", import.meta.url)),
    plugin,
    devArguments
  });
  // Found before anything is built, so a missing IDE fails at once
  const ide = resolveIdeHome({ flag: ideFlag(devArguments) });
  if (rest.includes(DRY_RUN_FLAG)) {
    console.log(`IDE: ${ide.name} ${ide.buildNumber} at ${ide.home}`);
    for (const { label, command, args, cwd } of steps) {
      console.log(`${label}: ${[command, ...args].join(" ")} (in ${cwd})`);
    }

    return;
  }

  for (const { label, command, args, cwd } of steps) {
    console.log(`> ${label}`);
    const { status, error } = spawnSync(command, args, {
      cwd,
      stdio: "inherit"
    });
    if (error !== undefined) {
      throw new Error(`cannot ${label}: ${command} did not start (${error.message}); install it or add it to PATH`);
    }

    if (status !== 0) {
      process.exitCode = status ?? 1;
      return;
    }
  }
}

main();
