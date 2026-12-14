import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { z } from "zod";

import { pluginAliases } from "#src/pipeline/bundle/aliases.js";
import { bundlePlugin } from "#src/pipeline/bundle/bundle.js";
import { copyProjectFiles } from "#src/pipeline/bundle/project-files.js";
import { createEntryLoader } from "#src/pipeline/load/entry-loader.js";

const moduleSchema = z.object({ icon: z.string() });
const SOURCE = 'import icon from "@/assets/run.svg";\nexport { icon };\n';

function project() {
  // The real path: a runner's temp folder is a short `runner~1` name, which Vite resolves to the long one.
  const root = realpathSync.native(mkdtempSync(path.join(tmpdir(), "asset-imports-"))).replaceAll("\\", "/");
  mkdirSync(path.join(root, "assets"));
  writeFileSync(path.join(root, "assets", "run.svg"), "<svg/>");
  writeFileSync(path.join(root, "entry.ts"), SOURCE);
  return root;
}

test("an import of an asset is its path in the project when the sources run", async () => {
  const root = project();
  const loader = await createEntryLoader({
    root,
    alias: pluginAliases({ rootAlias: true })
  });
  try {
    const { icon } = moduleSchema.parse(await loader.load(path.join(root, "entry.ts")));
    assert.equal(icon.toLowerCase(), `${root}/assets/run.svg`.toLowerCase());
  } finally {
    await loader.close();
  }
});

test("an import of an asset is the copy beside the bundle in the built plugin", async () => {
  const root = project();
  const outDir = path.join(root, "out");
  await bundlePlugin({
    root,
    entrySource: SOURCE.replace("@/", `${root}/`),
    outDir,
    isMinified: false,
    isWritten: true
  });
  copyProjectFiles({
    root,
    outDir
  });
  const built = moduleSchema.parse(await import(pathToFileURL(path.join(outDir, "main.mjs")).href));
  assert.equal(built.icon.toLowerCase(), `${outDir.replaceAll("\\", "/")}/assets/run.svg`.toLowerCase());
});
