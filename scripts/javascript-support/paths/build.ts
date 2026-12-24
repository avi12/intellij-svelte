import path from "node:path";

import { bundlePlugin } from "#src/pipeline/bundle/bundle.js";
import { BUNDLE_FILE } from "#src/pipeline/host/host-contract.js";

import { ENTRY, writeProject } from "./project.ts";
import { reportsOf } from "./reports.ts";
import type { Source } from "./sources.ts";

/**
 * Bundles every source as a plugin is built, and runs the bundle.
 *
 * @returns What was reported, and the log.
 */
export async function runBuild({ files, isMinified }: { files: readonly Source[]; isMinified: boolean }) {
  const project = writeProject({ files });
  const outDir = path.join(project.root, "out");
  try {
    await bundlePlugin({
      root: project.root,
      entrySource: `import ${JSON.stringify(path.join(project.root, ENTRY).replaceAll("\\", "/"))};`,
      outDir,
      isMinified,
      isWritten: true
    });
    return await reportsOf({
      before: ["--import", "./scripts/test/register.ts"],
      args: [path.join(outDir, BUNDLE_FILE)]
    });
  } finally {
    project.remove();
  }
}
