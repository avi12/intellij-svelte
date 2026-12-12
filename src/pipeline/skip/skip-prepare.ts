import { existsSync } from "node:fs";
import path from "node:path";

import { HostPlace } from "#src/manifest/files.js";
import { HOST_PROPERTIES_FILE, PLUGIN_XML_FILE } from "#src/pipeline/host/host-contract.js";
import { computePrepareKey } from "#src/toolchain/prepare-key.js";

import { forgetPrepared, readPrepared, writePrepared } from "./prepared-cache.ts";
import type { PreparedProject } from "./prepared-cache.ts";

/** What the console says when a prepare is not run again. */
const SKIPPED_LINE = "prepare: unchanged, skipped";

/** Whether the files of a generated host that a later step reads are still there. */
function isHostGenerated(hostDirectory: string) {
  return [
    path.join(HostPlace.RESOURCES, HOST_PROPERTIES_FILE),
    path.join(HostPlace.RESOURCES, PLUGIN_XML_FILE),
    HostPlace.APP
  ].every(name => existsSync(path.join(hostDirectory, name)));
}

/**
 * Runs `prepare` unless nothing it reads changed since the last one that went through. The record of that one is
 * forgotten before a run starts and written only once it ends, so a failed or half-done prepare never counts.
 *
 * @param options - The plugin folder, the command's flags, the IDE, and the prepare itself.
 * @returns The project the prepare returned and the IDE's non-dynamic points, or what the last prepare left when it
 *   is skipped.
 * @example
 *   const { project } = await prepareUnlessUnchanged({ root, flags: {}, ide, prepare, readNonDynamicPoints });
 */
export async function prepareUnlessUnchanged({
  root,
  flags,
  ide,
  prepare,
  readNonDynamicPoints,
  frameworkRoot
}: {
  root: string;
  flags: Readonly<Record<string, unknown>>;
  ide:
    | {
        home: string;
        build: string;
      }
    | undefined;
  prepare: () => Promise<PreparedProject>;
  /** Read when the prepare runs, and kept for the runs it lets pass. */
  readNonDynamicPoints: () => string[];
  /** The framework folder the key fingerprints; only a test names one. */
  frameworkRoot?: string | undefined;
}) {
  const earlier = readPrepared(root);
  const key = computePrepareKey({
    root,
    flags,
    ide,
    watched: earlier?.watched ?? [],
    frameworkRoot
  });
  const isUnchanged = key !== undefined && earlier?.key === key && isHostGenerated(earlier.project.hostDirectory);
  if (isUnchanged) {
    console.log(SKIPPED_LINE);
    return {
      project: earlier.project,
      nonDynamicPoints: earlier.nonDynamicPoints
    };
  }

  forgetPrepared(root);
  const project = await prepare();
  const watched = project.watchFolders;
  // The key was made before the prepare, with the folders known then: one that has since grown is made again next time
  const isWatchedSame = JSON.stringify(watched) === JSON.stringify(earlier?.watched ?? []);
  const nonDynamicPoints = readNonDynamicPoints();
  writePrepared({
    root,
    record: {
      key: isWatchedSame ? (key ?? null) : null,
      watched,
      nonDynamicPoints,
      project
    }
  });
  return {
    project,
    nonDynamicPoints
  };
}
