// Test coverage in the editor's gutter, from an LCOV report or from numbers of the plugin's own.

import { readProjectInfo } from "#src/ide/project/workspace/workspace.js";
import { LineStatus } from "#src/protocol/areas/editor/markers/decorations.js";

import { addHighlighters } from "./decorations.ts";

/** The runs of one line, counted from zero. */
export interface CoveredLine {
  readonly line: number;
  readonly hits: number;
  /** A line with a branch that never ran. */
  readonly isPartial?: boolean;
}

/** The measured lines of one file. */
export interface CoveredFile {
  /** Absolute, or relative to the project's folder. */
  readonly path: string;
  readonly lines: readonly CoveredLine[];
}

const PERCENT = 100;
const ABSOLUTE = /^(?:[A-Za-z]:)?[\\/]/u;

const Coverage = {
  COVERED: "covered",
  PARTIAL: "partial",
  UNCOVERED: "uncovered"
} as const;

type Coverage = (typeof Coverage)[keyof typeof Coverage];

const STYLES = {
  [Coverage.COVERED]: {
    lineStatus: LineStatus.ADDED,
    tooltip: "Covered"
  },
  [Coverage.PARTIAL]: {
    lineStatus: LineStatus.MODIFIED,
    tooltip: "Partly covered"
  },
  [Coverage.UNCOVERED]: {
    gutterColor: "#db5860",
    tooltip: "Not covered"
  }
} as const;

function coverageOf({ hits, isPartial }: CoveredLine) {
  if (hits === 0) {
    return Coverage.UNCOVERED;
  }

  return isPartial ? Coverage.PARTIAL : Coverage.COVERED;
}

/** Neighbouring lines of one kind as one range each. */
function rangesOf(lines: readonly CoveredLine[]) {
  const ranges = new Map<
    Coverage,
    {
      startLine: number;
      endLine: number;
    }[]
  >();
  for (const covered of lines.toSorted((first, second) => first.line - second.line)) {
    const coverage = coverageOf(covered);
    const known = ranges.get(coverage) ?? [];
    ranges.set(coverage, known);
    const last = known.at(-1);
    if (last && covered.line === last.endLine + 1) {
      last.endLine = covered.line;
    } else {
      known.push({
        startLine: covered.line,
        endLine: covered.line
      });
    }
  }

  return ranges;
}

function totalsOf(lines: readonly CoveredLine[]) {
  const covered = lines.filter(({ hits }) => hits > 0).length;
  return {
    covered,
    total: lines.length,
    percent: lines.length === 0 ? PERCENT : (covered / lines.length) * PERCENT
  };
}

/** The marks of one file's runs, or the file that could not be painted. */
async function paint({ path, highlighters }: { path: string; highlighters: Parameters<typeof addHighlighters>[0] }) {
  try {
    return { marks: await addHighlighters(highlighters) };
  } catch {
    return { failed: path };
  }
}

/**
 * Reads an LCOV report (`lcov.info`), which most coverage tools can write.
 *
 * @example
 * const files = parseLcov(await readFile("coverage/lcov.info", "utf8"));
 * @param report - The report's text.
 * @returns The files, with lines counted from zero.
 */
export function parseLcov(report: string) {
  const files: CoveredFile[] = [];
  let path = "";
  let lines = new Map<number, number>();
  let partial = new Set<number>();
  for (const record of report.split(/\r?\n/u)) {
    const separator = record.indexOf(":");
    const key = separator === -1 ? record : record.slice(0, separator);
    const values = record.slice(separator + 1).split(",");
    if (key === "SF") {
      path = record.slice(separator + 1);
      lines = new Map();
      partial = new Set();
    } else if (key === "DA") {
      const line = Number(values[0]) - 1;
      lines.set(line, (lines.get(line) ?? 0) + Number(values[1]));
    } else if (key === "BRDA") {
      const [line, , , taken] = values;
      if (taken === "0" || taken === "-") {
        partial.add(Number(line) - 1);
      }
    } else if (key === "end_of_record") {
      files.push({
        path,
        lines: Array.from(lines, ([line, hits]) => ({
          line,
          hits,
          ...(partial.has(line) && {
            isPartial: true
          })
        }))
      });
    }
  }

  return files;
}

let shown: { remove(): Promise<void> } | null = null;

/**
 * Takes away the coverage `showCoverage` painted.
 *
 * @example
 * await hideCoverage();
 */
export async function hideCoverage() {
  const previous = shown;
  shown = null;
  await previous?.remove();
}

/**
 * Paints covered, partly covered and uncovered lines in the gutter, in place of what was painted before.
 *
 * @example
 * const report = parseLcov(await readFile("coverage/lcov.info", "utf8"));
 * const { percent, files } = await showCoverage(report);
 * await hideCoverage();
 * @param report - The measured files, as `parseLcov` returns them.
 * @returns The totals, those of each file, and the paths that could not be painted.
 */
export async function showCoverage(report: readonly CoveredFile[]) {
  await hideCoverage();
  const { basePath } = await readProjectInfo();
  const painted = report.flatMap(({ path, lines }) => {
    const isAsGiven = ABSOLUTE.test(path) || basePath === null;
    const absolute = isAsGiven ? path : `${basePath}/${path}`;
    return [...rangesOf(lines)].map(([coverage, ranges]) =>
      paint({
        path,
        highlighters: {
          path: absolute.replaceAll("\\", "/"),
          ranges,
          style: STYLES[coverage]
        }
      })
    );
  });
  const settled = await Promise.all(painted);
  shown = {
    async remove() {
      // A development run of the plugin takes marks away itself, so one may be gone already
      await Promise.allSettled(settled.map(async ({ marks }) => marks?.remove()));
    }
  };
  return {
    ...totalsOf(report.flatMap(({ lines }) => lines)),
    files: report.map(({ path, lines }) => ({
      path,
      ...totalsOf(lines)
    })),
    failed: [...new Set(settled.flatMap(({ failed }) => (failed === undefined ? [] : [failed])))]
  };
}
