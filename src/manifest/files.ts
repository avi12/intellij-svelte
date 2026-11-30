import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { BUNDLE_DIRECTORY } from "#src/pipeline/host/host-contract.js";

/** The folders of the generated host project the build writes into, relative to it. */
export const HostPlace = {
  /** What ends up on the plugin's class path: descriptors, themes, templates, icons. */
  RESOURCES: "src/main/resources",
  KOTLIN: "src/main/kotlin",
  /** What ships as files beside the plugin's jars, where the host finds it on disk. */
  APP: BUNDLE_DIRECTORY
} as const;

/** A file the build puts in the host project: text it made, or a copy of a file or folder of the plugin's project. */
export type PlannedFile =
  | {
      readonly to: string;
      readonly text: string;
    }
  | {
      readonly to: string;
      readonly from: string;
    };

/**
 * Writes planned files into the host project.
 *
 * @param options - The host folder, and the files, each `to` relative to it.
 */
export function writePlannedFiles({ hostDirectory, files }: { hostDirectory: string; files: readonly PlannedFile[] }) {
  for (const file of files) {
    const target = path.join(hostDirectory, file.to);
    mkdirSync(path.dirname(target), { recursive: true });

    if ("text" in file) {
      writeFileSync(target, file.text);
    } else {
      cpSync(file.from, target, { recursive: true });
    }
  }
}
