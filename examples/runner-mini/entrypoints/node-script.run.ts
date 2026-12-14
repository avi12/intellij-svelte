import path from "node:path";

import { defineRunConfiguration } from "intellij-svelte/entrypoints";

import { options } from "./shared/options.ts";
import ScriptEditor from "./shared/ScriptEditor.svelte";

/** Where a coverage run writes its report, from the run's folder. */
const COVERAGE_REPORT = "coverage/lcov.info";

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
  // "Run with Coverage": Node's own test runner measures the script and writes an LCOV report
  coverage: {
    run: ({ options: { script }, projectPath }) => ({
      command: "node",
      args: [
        "--test",
        "--experimental-test-coverage",
        "--test-reporter=lcov",
        `--test-reporter-destination=${COVERAGE_REPORT}`,
        script
      ],
      ...(projectPath !== null && {
        cwd: projectPath
      })
    }),
    report: () => COVERAGE_REPORT
  },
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
