import { TestStatus } from "./test-results.ts";
import type { TestResult } from "./test-results.ts";

const INDENT = 4;
const SUBTEST = /^( *)# Subtest: (.*)$/u;
const OUTCOME = /^( *)(not )?ok\b(?: \d+)?(?: -)? ?(.*?)(?: # (SKIP|TODO)\b ?(.*))?$/iu;
const FIELD = /^(\s*)(\w+):\s?(.*)$/u;
const LOCATION = /^(.*):(\d+):\d+$/u;

function unquoted(value: string) {
  const isQuoted = value.length > 1 && value.startsWith("'") && value.endsWith("'");
  return isQuoted ? value.slice(1, -1).replaceAll("''", "'").replaceAll("\\\\", "\\") : value;
}

function detailsOf(fields: ReadonlyMap<string, string>) {
  const location = LOCATION.exec(fields.get("location") ?? "");
  const duration = Number(fields.get("duration_ms"));
  const message = fields.get("error") ?? fields.get("message");
  const stack = fields.get("stack");
  const expected = fields.get("expected");
  const actual = fields.get("actual");
  return {
    ...(message !== undefined && {
      message
    }),
    ...(stack !== undefined && {
      stack
    }),
    ...(expected !== undefined && {
      expected
    }),
    ...(actual !== undefined && {
      actual
    }),
    ...(Number.isFinite(duration) && {
      durationMs: Math.round(duration)
    }),
    ...(location && {
      file: location[1] ?? "",
      line: Number(location[2]) - 1
    })
  };
}

/**
 * Reads TAP, as `node --test --test-reporter=tap` and many runners print it, with its subtests and YAML details.
 *
 * @param options - The file the tests are in, for runners that name none: it links results to source and gutter.
 * @returns A reporter for one run.
 * @example
 *   tests: { reporter: ({ options }) => tapReporter({ file: options.file }) }
 */
export function tapReporter({ file }: { file?: string | undefined } = {}) {
  const suites: string[] = [];
  let pending: TestResult | undefined;
  let yaml: Map<string, string> | undefined;
  let block:
    | {
        key: string;
        indent: number;
        lines: string[];
      }
    | undefined;

  function take() {
    const result = pending && {
      ...(file !== undefined &&
        file !== "" && {
          file
        }),
      ...pending,
      ...detailsOf(yaml ?? new Map())
    };
    pending = undefined;
    yaml = undefined;
    block = undefined;
    return result;
  }

  function readYaml(line: string) {
    const isInBlock = block !== undefined && (line.trim() === "" || line.search(/\S/u) > block.indent);
    if (block && isInBlock) {
      block.lines.push(line.slice(block.indent + 2));
      yaml?.set(block.key, block.lines.join("\n").trimEnd());
      return;
    }

    block = undefined;
    const [, indent = "", key, value = ""] = FIELD.exec(line) ?? [];
    if (key === undefined) {
      return;
    }

    if (value.startsWith("|")) {
      block = {
        key,
        indent: indent.length,
        lines: []
      };
      return;
    }

    yaml?.set(key, unquoted(value));
  }

  return (line: string) => {
    if (yaml) {
      if (line.trim() === "...") {
        return take();
      }

      readYaml(line);
      return undefined;
    }

    if (pending && line.trim() === "---") {
      yaml = new Map();
      return undefined;
    }

    const finished = take();
    const subtest = SUBTEST.exec(line);
    if (subtest) {
      const depth = (subtest[1]?.length ?? 0) / INDENT;
      suites.length = depth;
      suites[depth] = subtest[2] ?? "";
      return finished;
    }

    const outcome = OUTCOME.exec(line);
    if (outcome) {
      const [, indent = "", isNot, name = "", directive, reason] = outcome;
      const depth = indent.length / INDENT;
      const passed = isNot ? TestStatus.FAILED : TestStatus.PASSED;
      pending = {
        test: [...suites.slice(0, depth), name],
        status: directive ? TestStatus.SKIPPED : passed,
        ...(reason && {
          message: reason
        })
      };
    }

    return finished;
  };
}
