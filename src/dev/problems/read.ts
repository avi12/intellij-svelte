import { problemAnswerSchema } from "#src/dev/problems/schema.js";
import { runStep, toolchain } from "#src/toolchain/addon.js";

/**
 * The problems that stand in a plugin's feed (or the machine's), as `dev` wrote them.
 *
 * @param query - The plugin folder, whether to read every plugin's feed, and the earliest time to keep.
 * @returns The feed's file and its standing problems, oldest first.
 * @throws {Error} When the feed cannot be read.
 * @example
 *   const { problems } = readProblems({ root: process.cwd(), isAll: false });
 */
export function readProblems({ root, isAll, since }: { root: string; isAll: boolean; since?: string | undefined }) {
  return runStep({
    step: toolchain().readProblems,
    input: {
      root,
      isAll,
      since
    },
    schema: problemAnswerSchema
  });
}
