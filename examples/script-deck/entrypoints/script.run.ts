import { readFile } from "node:fs/promises";

import { defineRunConfiguration } from "intellij-svelte/entrypoints";

import { options } from "./shared/run-options.ts";
import RunEditor from "./shared/RunEditor.svelte";
import { scriptsOf } from "./shared/scripts.ts";

// Run/Debug Configurations > Package Script, or right-click a package.json to make one
export const runConfiguration = defineRunConfiguration({
  name: "Package Script",
  description: "Runs a script of package.json",
  icon: "AllIcons.Actions.Execute",
  options,
  editor: RunEditor,
  validate: ({ script }) => (script === "" ? "Name the script to run" : undefined),
  run: ({ options: { script, packageManager }, projectPath }) => ({
    command: packageManager,
    args: ["run", script],
    ...(projectPath !== null && {
      cwd: projectPath
    })
  }),
  producer: {
    filePatterns: ["package.json"],
    async produce(file) {
      const [first] = scriptsOf(await readFile(file.path, "utf8"));
      return first
        ? {
            name: first.name,
            options: {
              script: first.name
            }
          }
        : null;
    }
  }
});
