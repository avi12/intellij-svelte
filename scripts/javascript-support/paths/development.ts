import path from "node:path";

import { MODULE_FORMAT_ENV, type ModuleFormat } from "#src/dev/native/module-format.js";

import { EDITED_VERSION } from "./failures.ts";
import { ENTRY, FRAMEWORK_ROOT, writeProject } from "./project.ts";
import { startReporter } from "./reports.ts";
import type { Source } from "./sources.ts";
import { DONE_KEY } from "./wire.ts";

/** The dev host without the IDE. */
export const DEVELOPMENT_CHILD = path.join(FRAMEWORK_ROOT, "src", "dev", "native", "fixtures", "real-server-child.ts");
const START_MS = 120_000;
const EDIT_MS = 60_000;
/** What the server says when a module of the project does not compile, after which nothing runs. */
export const UPDATE_FAILED = "update failed";

/**
 * Runs every source on the real `svelte-hot` and runtime, then again after an edit of each file.
 *
 * @returns What was reported, and the log.
 */
export async function runDevelopment({
  files,
  format
}: {
  files: readonly Source[];
  format: (typeof ModuleFormat)[keyof typeof ModuleFormat];
}) {
  const project = writeProject({ files });
  const run = startReporter({
    args: [DEVELOPMENT_CHILD, project.root, path.join(project.root, ENTRY)],
    env: {
      [MODULE_FORMAT_ENV]: format
    }
  });
  try {
    await run.until({
      isEnough: () =>
        run.reports.some(({ key }) => key === DONE_KEY) || run.log.some(line => line.includes(UPDATE_FAILED)),
      timeout: START_MS
    });
    const loaded = new Set(run.reports.filter(({ error }) => error === undefined).map(({ key }) => key));
    const edited = files.filter(({ keys }) => keys.every(key => loaded.has(key)));
    for (const source of edited) {
      project.edit(source);
    }

    const wanted = new Set(edited.flatMap(({ keys }) => keys));
    await run.until({
      isEnough: () =>
        new Set(run.reports.filter(({ version }) => version === EDITED_VERSION).map(({ key }) => key)).size >=
        wanted.size,
      timeout: EDIT_MS
    });
    return {
      reports: run.reports,
      log: run.log
    };
  } finally {
    await run.stop();
    project.remove();
  }
}
