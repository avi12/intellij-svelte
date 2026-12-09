// What a `<name>.ide-test.ts` file exports: tests that run inside a real IDE with the plugin installed.

import { z } from "zod";

/** Set by `intellij-svelte test`: builds then carry the tests, and the running plugin runs them. */
export const IDE_TESTS_ENV = "INTELLIJ_SVELTE_TESTS";

/** The file the running plugin writes its results into for the command that started it. */
export const IDE_TEST_REPORT_ENV = "INTELLIJ_SVELTE_TEST_REPORT";

/** Whether the tests run once or stay with the IDE. */
export const IdeTestMode = {
  /** Run every test once, then close the IDE. */
  RUN: "run",
  /** Run, and run an edited file's tests again; the IDE stays open. */
  WATCH: "watch"
} as const;

/** The last line of a report, before the number of failed tests. */
export const IDE_TEST_SUMMARY = "# failed ";

/** One thing the IDE underlines or flags in a file. */
export interface IdeHighlight {
  readonly message: string;
  /** The IDE's name of the severity: `ERROR`, `WARNING`, `WEAK_WARNING`, `INFORMATION`. */
  readonly severity: string;
  readonly start: number;
  readonly end: number;
}

/** One icon in the gutter. */
export interface IdeGutterIcon {
  readonly tooltip: string;
  readonly start: number;
}

/** A file of a test, open in a real editor. */
export interface IdeTestFile {
  readonly path: string;
  /** The text as it is in the editor. */
  text(): Promise<string>;
  /** Presses the keys at the caret, so typing and Enter handlers run. */
  type(text: string): Promise<void>;
  /** Runs an action by its id with this editor focused. */
  runAction(id: string): Promise<void>;
  /** The suggestions of completion at the caret. */
  complete(): Promise<readonly string[]>;
  /** What is underlined so far; highlighting takes a moment, so assert inside `waitFor`. */
  highlights(): Promise<readonly IdeHighlight[]>;
  /** The gutter icons so far; assert inside `waitFor`. */
  gutterIcons(): Promise<readonly IdeGutterIcon[]>;
}

/** What each test is given. */
export interface IdeTestContext {
  /** Writes a file into the project and opens it; `<caret>` in the text places the caret. */
  openFile(file: { name: string; text?: string }): Promise<IdeTestFile>;
  /** Runs the assertion again until it passes, or fails with its last error after 10 seconds. */
  waitFor<Value>(assertion: () => Value | Promise<Value>): Promise<Value>;
}

/** The tests of one file, by title. */
export type IdeTests = Readonly<Record<string, (context: IdeTestContext) => void | Promise<void>>>;

/** What a `<name>.ide-test.ts` file must export. */
export const ideTestsSchema = z.record(
  z.string(),
  z.custom<IdeTests[string]>(
    value => typeof value === "function",
    "each test is a function: async ({ openFile }) => {}"
  ),
  { error: "export the tests: export const ideTests = defineIdeTests({ 'does a thing': async () => {} })" }
);
