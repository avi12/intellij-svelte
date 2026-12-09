import { IDE_TEST_SUMMARY } from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";

/** What a report means for the command: 0 when every test passed, and why not otherwise. */
export function readTestReport(report: string) {
  const summary = report.split("\n").find(line => line.startsWith(IDE_TEST_SUMMARY));
  if (summary === undefined) {
    return {
      exitCode: 1,
      problem: "The IDE closed before the tests finished: is there a .ide-test.ts entrypoint? See the IDE's idea.log"
    };
  }

  const failed = Number(summary.slice(IDE_TEST_SUMMARY.length));
  return {
    exitCode: failed === 0 ? 0 : 1,
    problem: undefined
  };
}
