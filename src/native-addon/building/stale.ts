// Whether cargo's build of an addon is older than what it was built from. Cargo writes beside the library a dep-info
// file (`<name>.d`) listing every source it read, `include_str!`ed data included; with the workspace's manifests and
// lock file those are the inputs, so telling costs a handful of `stat` calls and no run of cargo.

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { CargoLayout } from "#src/dev/native/processes/binary.js";

const DEP_INFO_EXTENSION = ".d";
/** Beside the library: written when it was built, with the time the build started. */
const STAMP_EXTENSION = ".stamp";
/** A path of a dep-info line: runs of anything but a space, where `\ ` is a space of the path. */
const DEPENDENCY = /(?:\\ |[^ ])+/gu;

function sibling({ built, extension }: { built: string; extension: string }) {
  const { dir, name } = path.parse(built);
  return path.join(dir, `${name}${extension}`);
}

function modifiedAt(file: string) {
  return statSync(file, { throwIfNoEntry: false })?.mtimeMs;
}

/** The sources cargo says it read for `built`; none when it left no dep-info. */
function dependencies(built: string) {
  const depInfo = sibling({
    built,
    extension: DEP_INFO_EXTENSION
  });
  if (!existsSync(depInfo)) {
    return [];
  }

  return readFileSync(depInfo, "utf8")
    .split("\n")
    .flatMap(line => {
      const separator = line.indexOf(": ");
      return separator < 0 ? [] : (line.slice(separator + 2).match(DEPENDENCY) ?? []);
    })
    .map(file => file.trim().replaceAll("\\ ", " "));
}

function manifests(workspace: string) {
  const members = CargoLayout.CRATE_FOLDERS.map(folder => path.join(workspace, folder))
    .filter(crates => existsSync(crates))
    .flatMap(crates => readdirSync(crates).map(name => path.join(crates, name, CargoLayout.MANIFEST)));
  return [path.join(workspace, CargoLayout.MANIFEST), path.join(workspace, CargoLayout.LOCK), ...members].filter(file =>
    existsSync(file)
  );
}

// The stamp holds when the build started, so an edit made while cargo compiled still counts. A build that changed
// nothing leaves the library's time as it was, which only the stamp can tell; a library newer than the stamp was built
// by hand since.
function builtAt(built: string) {
  const library = modifiedAt(built) ?? 0;
  const stamp = sibling({
    built,
    extension: STAMP_EXTENSION
  });
  const stampedAt = modifiedAt(stamp);
  const isStampCurrent = stampedAt !== undefined && library <= stampedAt;
  return isStampCurrent ? Number(readFileSync(stamp, "utf8")) : library;
}

/**
 * Whether a source, manifest or data file of the build changed, or is gone, since `built` was made.
 *
 * @example
 *   const isRebuildNeeded = isBuildStale({ workspace: "/repo", built });
 */
export function isBuildStale({ workspace, built }: { workspace: string; built: string }) {
  const since = builtAt(built);
  return [...manifests(workspace), ...dependencies(built)].some(file => (modifiedAt(file) ?? Infinity) > since);
}

/**
 * Notes that cargo brought `built` up to date with the sources as they were at `startedAt`: an edit made while it
 * compiled is newer than the stamp, so it is built by the next look.
 *
 * @example
 *   stampBuild({ built, startedAt: Date.now() });
 */
export function stampBuild({ built, startedAt }: { built: string; startedAt: number }) {
  const stamp = sibling({
    built,
    extension: STAMP_EXTENSION
  });
  writeFileSync(stamp, String(startedAt));
}
