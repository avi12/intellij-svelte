import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { ensureServerBinary } from "#src/dev/native/processes/binary.js";
import { ensureAddonBuild } from "#src/native-addon/building/build.js";
import {
  BUNDLE_FILE,
  DEV_FRAMEWORK_MOVED_FILE,
  DEV_MANIFEST_FILE,
  DEV_REVIVE_FILE
} from "#src/pipeline/host/host-contract.js";
import { PROVIDER_KINDS } from "#src/pipeline/kinds/provider-kinds.js";
import type { DevelopmentManifest } from "#src/web-apis/runtime/environment/plugin-info.js";

import { PROVIDERS_FILE, renderProvidersModule } from "./entry-module.ts";

/** The entry module's file, which the dev server reads from disk. */
const ENTRY_FILE = "entry.js";
const RUNTIME_MODULE = new URL("../../dev/native/boot.js", import.meta.url).href;
const REVIVE_MODULE = new URL("../../dev/native/watch/revive.js", import.meta.url).href;

/**
 * Writes, where the host looks for the bundle, a few lines that start the
 * development server instead: the IDE starts Node on it as it would on a
 * bundle, and the server runs the plugin from its source.
 *
 * @param options - The project folder, the source of the entry module, the folder the host reads,
 *   the folders the server does not watch and the manifest `runtime.getManifest` answers from.
 * @throws {Error} When the server's binary or the runtime addon is missing and cannot be built.
 */
export function writeDevelopmentEntry({
  root,
  entrySource,
  entrypointsDirectory,
  outDir,
  ignoredFolders,
  alias = {},
  moduleFormat,
  manifest
}: {
  root: string;
  entrySource: string;
  entrypointsDirectory: string;
  outDir: string;
  ignoredFolders: readonly string[];
  alias?: Readonly<Record<string, string>>;
  moduleFormat?: string | undefined;
  manifest: DevelopmentManifest;
}) {
  // Built, or failed, here in the terminal rather than in the IDE
  ensureServerBinary();
  const addonArtifact = ensureAddonBuild();
  const entryFile = path.resolve(outDir, ENTRY_FILE);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(entryFile, entrySource);
  writeFileSync(path.resolve(outDir, DEV_MANIFEST_FILE), `${JSON.stringify(manifest)}\n`);
  const relative = path.relative(path.dirname(entryFile), path.resolve(entrypointsDirectory)).replaceAll("\\", "/");
  writeFileSync(
    path.resolve(outDir, PROVIDERS_FILE),
    renderProvidersModule({
      kinds: PROVIDER_KINDS,
      entrypoints: relative.startsWith(".") ? relative : `./${relative}`
    })
  );

  const options = JSON.stringify({
    root: path.resolve(root),
    entryFile,
    ignoredFolders,
    alias,
    moduleFormat,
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
  const watched = JSON.stringify({
    folders: [path.resolve(root)],
    moved: path.join(outDir, DEV_FRAMEWORK_MOVED_FILE),
    ignored: ["node_modules", ".git", "target", ...ignoredFolders]
  });
  writeFileSync(
    path.join(outDir, DEV_REVIVE_FILE),
    [`import { waitForEdit } from ${JSON.stringify(REVIVE_MODULE)};`, `waitForEdit(${watched});`, ""].join("\n")
  );
}
