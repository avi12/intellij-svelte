import path from "node:path";

import { defineRunConfiguration } from "intellij-svelte/entrypoints";

import { options } from "./shared/options.ts";
import ScriptEditor from "./shared/ScriptEditor.svelte";

export const runConfiguration = defineRunConfiguration({
  name: "Node Script (mini)",
  description: "Runs a .mjs file with Node",
  icon: "AllIcons.Actions.Execute",
  options,
  editor: ScriptEditor,
  validate: ({ script }) => (script === "" ? "Choose the script to run" : undefined),
  run: ({ options: { script, argument }, projectPath }) => ({
    command: "node",
    args: argument === "" ? [script] : [script, argument],
    ...(projectPath !== null && {
      cwd: projectPath
    })
  }),
  producer: {
    filePatterns: ["*.mjs"],
    produce: file => ({
      name: path.basename(file.path),
      options: {
        script: file.path
      }
    })
  }
});
