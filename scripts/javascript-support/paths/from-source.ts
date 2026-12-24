import { writeFileSync } from "node:fs";
import path from "node:path";

import { CONFIG_FILE } from "#src/pipeline/host/host-contract.js";

import { ENTRY, writeProject } from "./project.ts";
import { reportsOf } from "./reports.ts";
import type { Source } from "./sources.ts";

/** The programs that run a plugin's code from its files, with no bundle and no dev server. */
export const SourceProgram = {
  /** Node itself, with the hooks the tests of components run under. */
  TESTS: "tests",
  /** What a build reads the entrypoints with. */
  ENTRYPOINTS: "entrypoints",
  /** What reads `intellij-svelte.config.ts`, and the modules it imports. */
  CONFIG: "config"
} as const;

const HOOKS = ["--import", "./scripts/test/register.ts"];
const CONFIG = `import "./${ENTRY}";
export default {
  manifest: {
    id: "local.javascript",
    name: "JavaScript",
    vendor: { name: "Someone" },
    description: "Reads every finished feature of the language"
  }
};
`;

/**
 * Runs every source from its file.
 *
 * @returns What was reported, and the log.
 */
export async function runFromSource({
  files,
  program
}: {
  files: readonly Source[];
  program: (typeof SourceProgram)[keyof typeof SourceProgram];
}) {
  const project = writeProject({
    files,
    // A build reads what a component's module says, and draws nothing
    isDrawn: program !== SourceProgram.ENTRYPOINTS
  });
  writeFileSync(path.join(project.root, CONFIG_FILE), CONFIG);
  try {
    return await (program === SourceProgram.TESTS
      ? reportsOf({
          before: HOOKS,
          args: [path.join(project.root, ENTRY)]
        })
      : reportsOf({
          args: [path.join(import.meta.dirname, "programs", `${program}.ts`), project.root]
        }));
  } finally {
    project.remove();
  }
}
