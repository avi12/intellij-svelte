#!/usr/bin/env node
import { fileURLToPath } from "node:url";

import { Command, readArguments, USAGE } from "./arguments.ts";
import { nodeProblem } from "./node-version.ts";

// Little is imported here on purpose: during `dev` this process only waits for the native loop, so
// what it loads is the memory it holds for the whole run.

async function main() {
  const problem = nodeProblem(process.versions.node);
  if (problem !== undefined) {
    throw new Error(problem);
  }

  const parsed = readArguments();
  if (parsed === undefined) {
    return;
  }

  const { values, positionals } = parsed;
  if (values.help || positionals[0] === "help") {
    console.log(USAGE);
    return;
  }

  if (positionals[0] === Command.STATUS) {
    const { formatStatus, readStatuses } = await import("#src/dev/status.js");
    const statuses = readStatuses({
      root: values.root,
      isAll: values.all
    });
    if (statuses.length === 0) {
      console.log(
        "No dev run has written a status here: `intellij-svelte dev` is not running, or is older than this command"
      );
    }

    for (const status of statuses) {
      console.log(values.json ? JSON.stringify(status) : formatStatus(status));
    }
    return;
  }

  if (positionals[0] === Command.PROBLEMS) {
    const { runProblemsCommand } = await import("./problems.ts");
    await runProblemsCommand({
      root: values.root,
      isAll: values.all,
      isJson: values.json,
      isFollow: values.follow,
      since: values.since
    });
    return;
  }

  // Watching tests is a sandbox `dev` run that carries them, so an edit is hot swapped in and run again
  const isTestWatch = positionals[0] === Command.TEST && values.watch;
  if (isTestWatch) {
    const { watchIdeTests } = await import("./test/watch.ts");
    watchIdeTests(parsed);
  }

  const cli = fileURLToPath(import.meta.url);
  const isLoop = positionals[0] === Command.DEV && values.report === undefined;
  if (isLoop) {
    const { runDevLoop } = await import("./dev/native-loop.ts");
    runDevLoop({
      values,
      cli
    });
    return;
  }

  const { runCommand } = await import("./commands.ts");
  await runCommand(parsed);
}

try {
  await main();
} catch (error) {
  // What went wrong is written for the developer; a stack would bury it.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
