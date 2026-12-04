import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ensureServerBinary } from "#src/dev/native/binary.js";
import { ensureAddonBuild } from "#src/native-addon/build.js";
import { BUNDLE_FILE } from "#src/pipeline/host/host-contract.js";

/** The entry module's file, which the dev server reads from disk. */
const ENTRY_FILE = "entry.js";
const RUNTIME_MODULE = new URL("../../dev/native/host.js", import.meta.url).href;

/**
 * Writes, where the host looks for the bundle, a few lines that start the
 * development server instead: the IDE starts Node on it as it would on a
 * bundle, and the server runs the plugin from its source.
 *
 * @param options - The project folder, the source of the entry module, the folder the host reads
 *   and the folders the server does not watch.
 * @throws {Error} When the server's binary or the runtime addon is missing and cannot be built.
 */
export function writeDevelopmentEntry({
  root,
  entrySource,
  outDir,
  ignoredFolders,
  alias = {}
}: {
  root: string;
  entrySource: string;
  outDir: string;
  ignoredFolders: readonly string[];
  alias?: Readonly<Record<string, string>>;
}) {
  // Built, or failed, here in the terminal rather than in the IDE
  ensureServerBinary();
  const addonArtifact = ensureAddonBuild();
  const entryFile = path.resolve(outDir, ENTRY_FILE);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(entryFile, entrySource);

  const options = JSON.stringify({
    root: path.resolve(root),
    entryFile,
    ignoredFolders,
    alias,
    addonArtifact
  });
  writeFileSync(
    path.join(outDir, BUNDLE_FILE),
    [
      `import { startDevelopmentServer } from ${JSON.stringify(RUNTIME_MODULE)};`,
      `await startDevelopmentServer(${options});`,
      ""
    ].join("\n")
  );
}
