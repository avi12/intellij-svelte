import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { BUNDLE_FILE } from "#src/pipeline/host/host-contract.js";

const SERVER_MODULE = new URL("../../dev/server/server.js", import.meta.url).href;

/**
 * Writes, where the host looks for the bundle, a few lines that start the
 * development server instead: the IDE starts Node on it as it would on a
 * bundle, and the server runs the plugin from its source.
 *
 * @param options - The project folder, the source of the entry module, the folder the host reads
 *   and the folders the server does not watch.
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
  const options = JSON.stringify({
    root: path.resolve(root),
    entrySource,
    ignoredFolders,
    alias
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(
    path.join(outDir, BUNDLE_FILE),
    [
      `import { startDevelopmentServer } from ${JSON.stringify(SERVER_MODULE)};`,
      `await startDevelopmentServer(${options});`,
      ""
    ].join("\n")
  );
}
