import { ideLink } from "#src/ide/connection.js";
import type { DiffRequest, MergeRequest } from "#src/protocol/areas/editor/diff.js";
import { DiffMessageType } from "#src/protocol/areas/editor/diff.js";

/**
 * Opens the IDE's diff viewer on two texts or files.
 *
 * @example
 *   await showDiff({ original: before, modified: { path: "/project/a.json" }, fileName: "a.json" });
 */
export async function showDiff(request: DiffRequest) {
  await ideLink().sendMessage(DiffMessageType.SHOW_DIFF, request);
}

/**
 * Opens the IDE's three-way merge viewer and waits for the user. Resolves to the merged text, or null when the user
 * cancelled.
 *
 * @example
 *   const merged = await showMerge({ base, ours, theirs, fileName: "a.json" });
 *   if (merged !== null) save(merged);
 */
export async function showMerge(request: MergeRequest) {
  const { result } = await ideLink().sendMessage(DiffMessageType.SHOW_MERGE, request);
  return result;
}
