// What the native dev loop needs to know of a prepared project, which only JavaScript can tell it. The loop reads it
// with `tooling/crates/host-hot/src/report.rs`; `tooling/crates/host-hot/tests/report.json` is the example both check.

import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { CargoLayout } from "#src/dev/native/processes/binary.js";
import { pluginRestartInputs } from "#src/dev/reload/restart-inputs.js";
import { discoverEntrypoints } from "#src/pipeline/discover.js";
import { gradleJavaHome } from "#src/pipeline/environment/java-home.js";
import { developmentProperties } from "#src/pipeline/host/dev-properties.js";
import { HOTSWAP_PROPERTY } from "#src/pipeline/host/host-contract.js";
import { HOST_TEMPLATE } from "#src/pipeline/host/host-project.js";
import type { prepareProject } from "#src/pipeline/project.js";

/** The framework's own sources and build, which only a linked (not an installed) package has. */
const FRAMEWORK_SOURCES = fileURLToPath(new URL("../../../src", import.meta.url));
const FRAMEWORK_BUILD = fileURLToPath(new URL("../../../scripts/pack/build.ts", import.meta.url));

/** What the addons the build runs are made from, outside `src/`'s own modules: an edit there prepares again. */
const NATIVE_SOURCES = [
  ...CargoLayout.CRATE_FOLDERS,
  CargoLayout.MANIFEST,
  CargoLayout.LOCK,
  "src/theme/generated",
  "src/theme/types.ts"
].map(relative => fileURLToPath(new URL(`../../../${relative}`, import.meta.url)));

/** What `devReport` is made from. */
export interface Prepared {
  project: Awaited<ReturnType<typeof prepareProject>>;
  root: string;
  /** The Gradle properties of the run. */
  properties: Readonly<Record<string, string>>;
  ideHome: string | undefined;
  /** The plugins folder of the developer's own IDE; absent for a sandbox run. */
  pluginsFolder: string | undefined;
  /** The folder of the test IDE; absent outside a sandbox run. */
  testIde: string | undefined;
  ideArguments: readonly string[];
  nonDynamicPoints: readonly string[];
}

/**
 * The report of a prepared project.
 *
 * @example
 *   const report = devReport({ project, root, properties, ideHome, pluginsFolder, ideArguments: [], nonDynamicPoints });
 */
function devReport({
  project,
  root,
  properties,
  ideHome,
  pluginsFolder,
  testIde,
  ideArguments,
  nonDynamicPoints
}: Prepared) {
  const { hostDirectory, outDir, sources, watchFolders } = project;
  const isLinked = existsSync(FRAMEWORK_BUILD);
  return {
    hostDirectory,
    outDirectory: path.resolve(root, outDir),
    sources: {
      root: sources.root,
      configFile: sources.configFile,
      entrypointsDirectory: sources.entrypointsDirectory,
      entrypoints: discoverEntrypoints(sources.entrypointsDirectory).map(({ file }) => file),
      alias: sources.alias
    },
    watchFolders: watchFolders.filter(folder => existsSync(folder)),
    properties,
    pluginName: project.properties.pluginName,
    exchange: developmentProperties(hostDirectory)[HOTSWAP_PROPERTY],
    javaHome:
      gradleJavaHome({
        javaHome: process.env["JAVA_HOME"],
        ideHome
      }) ?? null,
    ideHome: ideHome ?? null,
    pluginsFolder: pluginsFolder ?? null,
    testIde: testIde ?? null,
    ideArguments,
    nonDynamicPoints,
    framework: {
      hostSources: path.join(HOST_TEMPLATE, "src"),
      sources: isLinked ? FRAMEWORK_SOURCES : null,
      buildScript: isLinked ? FRAMEWORK_BUILD : null,
      nativeSources: isLinked ? NATIVE_SOURCES : []
    },
    restartInputs: pluginRestartInputs(root).filter(input => existsSync(input.path))
  };
}

/** Writes the report where the dev loop reads it. */
export function writeDevReport({ file, prepared }: { file: string; prepared: Prepared }) {
  writeFileSync(file, JSON.stringify(devReport(prepared)));
}
