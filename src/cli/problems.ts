import { createReadStream, statSync, watchFile } from "node:fs";
import { createInterface } from "node:readline";

import { readProblems } from "#src/dev/problems/read.js";
import { type Problem, problemSchema, ProblemSource, ProblemState } from "#src/dev/problems/schema.js";

const FOLLOW_INTERVAL_MS = 500;

const FIX_PREFIX = "Fix: ";

/**
 * The mechanical edit a problem names, such as the IDE error that `invokeLater(..., ModalityState.any())` raises: the
 * host writes a `Fix:` line into the detail only when the same replacement at the named place cures it.
 *
 * @param problem - A line of the feed.
 * @returns The edit to make, or undefined when the problem has none.
 * @example
 *   fixOf(problem); // "Replace ModalityState.any() with ModalityState.nonModal() at the plugin frame (...)"
 */
export function fixOf(problem: Pick<Problem, "source" | "detail" | "state">) {
  const isFixable = problem.source === ProblemSource.IDE_ERROR && problem.state === ProblemState.RAISED;
  if (!isFixable) {
    return undefined;
  }

  const line = problem.detail.split("\n").find(text => text.startsWith(FIX_PREFIX));
  return line?.slice(FIX_PREFIX.length);
}

/** One problem as the terminal shows it: the severity, source and title, where it is, then what went wrong. */
function formatProblem(problem: Problem) {
  const place =
    problem.file === undefined
      ? ""
      : [problem.file, problem.line, problem.column].filter(part => part !== undefined).join(":");
  const prefix = problem.state === ProblemState.RECOVERED ? "recovered" : problem.severity;
  const fix = fixOf(problem);
  const head = `[${prefix}] ${problem.source}: ${problem.title}${fix === undefined ? "" : " [fix]"}`;
  // A detail that already names the place (a compiler's own line) is not told it twice
  const isPlaceInDetail = place !== "" && problem.detail.includes(place);
  const where = [isPlaceInDetail ? undefined : place, problem.code]
    .filter(part => part !== undefined && part !== "")
    .join(" ");
  const indented = problem.detail
    .split("\n")
    .map(line => `  ${line}`)
    .join("\n");
  return [head, where === "" ? undefined : `  ${where}`, problem.state === ProblemState.RAISED ? indented : undefined]
    .filter(line => line !== undefined)
    .join("\n");
}

/** Prints the problems that stand and, with `follow`, every line the feed gains until the process ends. */
export async function runProblemsCommand({
  root,
  isAll,
  isJson,
  isFollow,
  since
}: {
  root: string;
  isAll: boolean;
  isJson: boolean;
  isFollow: boolean;
  since: string | undefined;
}) {
  const { file, problems } = readProblems({
    root,
    isAll,
    since
  });
  function show(problem: Problem) {
    console.log(isJson ? JSON.stringify(problem) : formatProblem(problem));
  }

  for (const problem of problems) {
    show(problem);
  }

  const isQuietRun = problems.length === 0 && !isJson && !isFollow;
  if (isQuietRun) {
    console.log(`No problems stand (${file})`);
  }

  if (!isFollow) {
    return;
  }

  await follow({
    file,
    show
  });
}

async function follow({ file, show }: { file: string; show: (problem: Problem) => void }) {
  let offset = statSyncSize(file);
  let isReading = false;
  watchFile(file, { interval: FOLLOW_INTERVAL_MS }, async () => {
    if (isReading) {
      return;
    }

    isReading = true;
    const size = statSyncSize(file);
    // A rotated feed starts over from its beginning
    if (size < offset) {
      offset = 0;
    }

    const lines = createInterface({ input: createReadStream(file, { start: offset }) });
    for await (const line of lines) {
      const parsed = problemSchema.safeParse(JSON.parse(line));
      if (parsed.success) {
        show(parsed.data);
      }
    }

    offset = size;
    isReading = false;
  });
  await new Promise(() => undefined);
}

function statSyncSize(file: string) {
  try {
    return statSync(file).size;
  } catch {
    return 0;
  }
}
