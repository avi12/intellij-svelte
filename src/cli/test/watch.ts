// Kept apart from `ide-tests.ts`, which loads the whole build: the process that watches only waits.

import { Command } from "#src/cli/arguments.js";
import type { Arguments } from "#src/cli/arguments.js";
import { IDE_TESTS_ENV, IdeTestMode } from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";

/** Turns `test --watch` into the sandbox `dev` run that carries the tests. */
export function watchIdeTests({ values, positionals }: Arguments) {
  process.env[IDE_TESTS_ENV] = IdeTestMode.WATCH;
  values.sandbox = true;
  positionals[0] = Command.DEV;
}
