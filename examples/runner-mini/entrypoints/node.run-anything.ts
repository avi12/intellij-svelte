import { spawn } from "node:child_process";

import { defineRunAnything } from "intellij-svelte/entrypoints";

const SCRIPTS = ["--version", "--test", "--watch"];

// Run Anything (Ctrl twice): "node --te" suggests "--test", and Enter runs it in the project
export const runAnything = defineRunAnything({
  title: "Node",
  suggest: text =>
    SCRIPTS.filter(script => script.startsWith(text)).map(command => ({
      command,
      description: "node"
    })),
  run(command) {
    spawn("node", command.split(" "), {
      stdio: "ignore",
      detached: true
    }).unref();
  }
});
