#!/usr/bin/env node
import { fileURLToPath } from "node:url";

import { Command, readArguments, USAGE } from "./arguments.ts";

// Little is imported here on purpose: during `dev` this process only waits for the native loop, so
// what it loads is the memory it holds for the whole run.

async function main() {
  const parsed = readArguments();
  if (parsed === undefined) {
    return;
  }

  const { values, positionals } = parsed;
  if (values.help || positionals[0] === "help") {
    console.log(USAGE);
    return;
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
