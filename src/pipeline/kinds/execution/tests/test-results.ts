// What a run configuration with `tests` reports, and the one spelling of a test's address that the results tree and
// the gutter icons share.

/** The states a test is reported in. */
export const TestStatus = {
  RUNNING: "running",
  PASSED: "passed",
  FAILED: "failed",
  SKIPPED: "skipped"
} as const;

/** One of `TestStatus`. */
export type TestStatus = (typeof TestStatus)[keyof typeof TestStatus];

/** One thing a test runner said about one test. */
export interface TestResult {
  /** The names of the suites around the test, then its own. */
  readonly test: readonly string[];
  readonly status: TestStatus;
  /** Why it failed or was skipped. */
  readonly message?: string;
  readonly stack?: string;
  /** With `actual`, the results tree offers "click to see difference". */
  readonly expected?: string;
  readonly actual?: string;
  readonly durationMs?: number;
  /** The file of the test: a double click opens it, and the gutter icon of the test shows its last result. */
  readonly file?: string;
  /** The line of the test, from zero. */
  readonly line?: number;
}

/** Reads the output of one run, a line at a time; the last line it is given is empty. */
export type TestReporter = (line: string) => TestResult | readonly TestResult[] | undefined;

const TEST_LOCATION_PROTOCOL = "intellij-svelte-test";

/** The address the IDE keeps the last result of a test under. */
export function testLocationUrl({ file, test }: { file: string; test: readonly string[] }) {
  return `${TEST_LOCATION_PROTOCOL}://${[file.replaceAll("\\", "/"), ...test].join("::")}`;
}
