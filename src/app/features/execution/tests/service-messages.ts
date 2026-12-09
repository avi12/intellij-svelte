// The IDE's test tree reads TeamCity service messages; this writes them from results, with ids, so results of tests
// that run at once may arrive in any order.

import { testLocationUrl, TestStatus } from "#src/pipeline/kinds/execution/tests/test-results.js";
import type { TestResult } from "#src/pipeline/kinds/execution/tests/test-results.js";

const ROOT_ID = "0";

const NodeState = {
  SUITE: "suite",
  RUNNING: "running",
  DONE: "done"
} as const;

type NodeState = (typeof NodeState)[keyof typeof NodeState];

const ESCAPES: Readonly<Record<string, string>> = {
  "|": "||",
  "'": "|'",
  "\n": "|n",
  "\r": "|r",
  "[": "|[",
  "]": "|]"
};

function escape(value: string) {
  return value.replaceAll(/[|'\n\r[\]]/gu, character => ESCAPES[character] ?? character);
}

function message({ name, attributes }: { name: string; attributes: Readonly<Record<string, string | undefined>> }) {
  const written = Object.entries(attributes)
    .flatMap(([key, value]) => (value === undefined ? [] : [`${key}='${escape(value)}'`]))
    .join(" ");
  return `##teamcity[${[name, written].filter(Boolean).join(" ")}]`;
}

function idOf(test: readonly string[]) {
  return test.length === 0 ? ROOT_ID : JSON.stringify(test);
}

/** The writer of one run: `start`, then `write` per result, then `finish`, each returning whole lines. */
export function createServiceMessages() {
  const nodes = new Map<
    string,
    {
      test: readonly string[];
      state: NodeState;
      hasFailure: boolean;
    }
  >();

  function identity(test: readonly string[]) {
    return {
      name: test.at(-1) ?? "",
      nodeId: idOf(test)
    };
  }

  function opening({ test, file, line }: TestResult) {
    return {
      ...identity(test),
      parentNodeId: idOf(test.slice(0, -1)),
      locationHint:
        file === undefined
          ? undefined
          : testLocationUrl({
              file,
              test
            }),
      metainfo: line === undefined ? undefined : String(line)
    };
  }

  function openSuites({ test, file }: TestResult) {
    return test.slice(0, -1).flatMap((_, depth) => {
      const suite = test.slice(0, depth + 1);
      if (nodes.has(idOf(suite))) {
        return [];
      }

      nodes.set(idOf(suite), {
        test: suite,
        state: NodeState.SUITE,
        hasFailure: false
      });
      return [
        message({
          name: "testSuiteStarted",
          attributes: opening({
            test: suite,
            status: TestStatus.RUNNING,
            ...(file !== undefined && {
              file
            })
          })
        })
      ];
    });
  }

  function markFailed(test: readonly string[]) {
    for (let depth = 1; depth < test.length; depth++) {
      const suite = nodes.get(idOf(test.slice(0, depth)));
      if (suite) {
        suite.hasFailure = true;
      }
    }
  }

  function outcome(result: TestResult) {
    const { status, test, message: reason, stack, expected, actual, durationMs } = result;
    const duration = durationMs === undefined ? undefined : String(durationMs);
    const lines: string[] = [];
    if (status === TestStatus.FAILED) {
      markFailed(test);
      const isComparison = expected !== undefined && actual !== undefined;
      lines.push(
        message({
          name: "testFailed",
          attributes: {
            ...identity(test),
            message: reason ?? "",
            details: stack ?? "",
            ...(isComparison && {
              type: "comparisonFailure",
              expected,
              actual
            }),
            duration
          }
        })
      );
    }

    if (status === TestStatus.SKIPPED) {
      lines.push(
        message({
          name: "testIgnored",
          attributes: {
            ...identity(test),
            message: reason ?? ""
          }
        })
      );
    }

    lines.push(
      message({
        name: "testFinished",
        attributes: {
          ...identity(test),
          duration
        }
      })
    );
    return lines;
  }

  function writeTest(result: TestResult) {
    const id = idOf(result.test);
    const known = nodes.get(id)?.state;
    if (known === NodeState.DONE) {
      return [];
    }

    const lines = openSuites(result);
    if (known === undefined) {
      lines.push(
        message({
          name: "testStarted",
          attributes: opening(result)
        })
      );
    }

    const isRunning = result.status === TestStatus.RUNNING;
    nodes.set(id, {
      test: result.test,
      state: isRunning ? NodeState.RUNNING : NodeState.DONE,
      hasFailure: false
    });
    return isRunning ? lines : [...lines, ...outcome(result)];
  }

  function closeSuite(result: TestResult) {
    const suite = nodes.get(idOf(result.test));
    if (!suite) {
      return [];
    }

    suite.state = NodeState.DONE;
    // A suite that failed with no failed test (a hook threw) would show green without a test to carry the reason
    const isOwnFailure = result.status === TestStatus.FAILED && !suite.hasFailure;
    const own = isOwnFailure
      ? writeTest({
          ...result,
          test: [...result.test, "(suite)"]
        })
      : [];
    return [
      ...own,
      message({
        name: "testSuiteFinished",
        attributes: identity(result.test)
      })
    ];
  }

  function write(result: TestResult) {
    if (result.test.length === 0) {
      return [];
    }

    const isSuite = nodes.get(idOf(result.test))?.state === NodeState.SUITE;
    if (!isSuite) {
      return writeTest(result);
    }

    return result.status === TestStatus.RUNNING ? [] : closeSuite(result);
  }

  return {
    start: () => [
      message({
        name: "enteredTheMatrix",
        attributes: {}
      })
    ],
    write,
    finish() {
      const open = [...nodes.values()].filter(({ state }) => state !== NodeState.DONE).toReversed();
      return open.flatMap(({ test, state }) =>
        state === NodeState.SUITE
          ? [
              message({
                name: "testSuiteFinished",
                attributes: identity(test)
              })
            ]
          : write({
              test,
              status: TestStatus.FAILED,
              message: "The run ended before this test did"
            })
      );
    }
  };
}
