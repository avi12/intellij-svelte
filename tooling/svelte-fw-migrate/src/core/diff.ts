/** Lines of context around each change */
const CONTEXT = 3;

/** One line of an edit script */
interface Line {
  readonly mark: " " | "-" | "+";
  readonly text: string;
  readonly oldLine: number;
  readonly newLine: number;
}

/** The longest-common-subsequence edit script between two line lists */
function editScript({ before, after }: { before: readonly string[]; after: readonly string[] }) {
  const rows = before.length + 1;
  const columns = after.length + 1;
  const lengths = new Uint32Array(rows * columns);
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      const isSame = before[i] === after[j];
      lengths[i * columns + j] = isSame
        ? (lengths[(i + 1) * columns + j + 1] ?? 0) + 1
        : Math.max(lengths[(i + 1) * columns + j] ?? 0, lengths[i * columns + j + 1] ?? 0);
    }
  }
  const script: Line[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    const isSame = i < before.length && j < after.length && before[i] === after[j];
    const isRemoval =
      !isSame &&
      (j >= after.length ||
        (i < before.length && (lengths[(i + 1) * columns + j] ?? 0) >= (lengths[i * columns + j + 1] ?? 0)));
    if (isSame) {
      script.push({
        mark: " ",
        text: before[i] ?? "",
        oldLine: i++,
        newLine: j++
      });
    } else if (isRemoval) {
      script.push({
        mark: "-",
        text: before[i] ?? "",
        oldLine: i++,
        newLine: j
      });
    } else {
      script.push({
        mark: "+",
        text: after[j] ?? "",
        oldLine: i,
        newLine: j++
      });
    }
  }
  return script;
}

/** The [start, end) ranges of the script to show: each change with its context, overlapping ones merged */
function hunkRanges(script: readonly Line[]) {
  const ranges: {
    start: number;
    end: number;
  }[] = [];
  for (const [index, line] of script.entries()) {
    if (line.mark === " ") {
      continue;
    }

    const start = Math.max(0, index - CONTEXT);
    const end = Math.min(script.length, index + CONTEXT + 1);
    const last = ranges.at(-1);
    if (last && start <= last.end) {
      last.end = end;
      continue;
    }

    ranges.push({
      start,
      end
    });
  }
  return ranges;
}

/**
 * A unified diff of two texts, under `--- a/` and `+++ b/` headers
 * @example
 * const patch = unifiedDiff({ oldName: "a.ts", newName: "b.ts", before: "x\n", after: "y\n" });
 * console.log(patch);
 */
export function unifiedDiff({
  oldName,
  newName,
  before,
  after
}: {
  oldName: string;
  newName: string;
  before: string;
  after: string;
}) {
  const script = editScript({
    before: before.split("\n"),
    after: after.split("\n")
  });
  const output = [`--- a/${oldName}`, `+++ b/${newName}`];
  for (const { start, end } of hunkRanges(script)) {
    const lines = script.slice(start, end);
    const first = lines[0];
    const oldCount = lines.filter(({ mark }) => mark !== "+").length;
    const newCount = lines.filter(({ mark }) => mark !== "-").length;
    output.push(`@@ -${(first?.oldLine ?? 0) + 1},${oldCount} +${(first?.newLine ?? 0) + 1},${newCount} @@`);
    output.push(...lines.map(({ mark, text }) => mark + text));
  }
  return output.join("\n");
}
