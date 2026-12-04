import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineRunConfiguration } from "intellij-svelte/entrypoints";
import { runtime } from "intellij-svelte/web-apis";
import { z } from "zod";

/** The toy language's runner and debug adapter, in `public/`. */
function adapterScript() {
  return fileURLToPath(runtime.getURL("steps-adapter.mjs"));
}

export const runConfiguration = defineRunConfiguration({
  name: "Steps (mini)",
  description: "Runs and debugs a .steps file",
  options: z.object({
    program: z.string().default("")
  }),
  validate: ({ program }) => (program === "" ? "Run it from a .steps file, which fills the program in" : undefined),
  run: ({ options: { program } }) => ({
    command: process.execPath,
    args: [adapterScript(), "--run", program]
  }),
  debug: {
    filePatterns: ["*.steps"],
    start: ({ options: { program } }) => ({
      adapter: {
        command: process.execPath,
        args: [adapterScript()]
      },
      arguments: {
        program
      }
    })
  },
  producer: {
    filePatterns: ["*.steps"],
    produce: file => ({
      name: path.basename(file.path),
      options: {
        program: file.path
      }
    })
  }
});
