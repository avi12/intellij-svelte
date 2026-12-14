// Runs the plugin's `.ide-test.ts` files inside the IDE and reports them as TAP.

import { appendFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import type { PluginFeatureContext } from "#src/app/feature.js";
import {
  IDE_TEST_REPORT_ENV,
  IDE_TEST_SUMMARY,
  IDE_TESTS_ENV,
  IdeTestMode,
  ideTestsSchema
} from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";
import type { IdeTests } from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";
import { IdeTestStep } from "#src/protocol/areas/execution/testing.js";
import { TestingMessageType } from "#src/protocol/areas/execution/testing.js";

import { createIdeTestContext } from "./ide-test-context.ts";

const TEST_TIMEOUT_SECONDS = 60;
const MS_PER_SECOND = 1000;

/** Runs one file again; set while the feature is attached in watch mode. */
let runAgain: ((file: { name: string; tests: IdeTests }) => void) | undefined;

function checked({ name, tests }: { name: string; tests: unknown }) {
  const parsed = ideTestsSchema.safeParse(tests);
  if (!parsed.success) {
    throw new Error(`${name}.ide-test: ${z.prettifyError(parsed.error)}`);
  }

  return parsed.data;
}

/**
 * Runs an edited test file again in the running IDE. The build lists this in the generated entry of a development
 * run; plugin code never calls it.
 *
 * @param options - The file's name, and its new export, or nothing when the edited module did not load.
 * @example
 *   replaceIdeTestsInDevelopment({ name: "greeting", tests: module?.ideTests });
 */
export function replaceIdeTestsInDevelopment({ name, tests }: { name: string; tests: unknown }) {
  if (tests !== undefined) {
    runAgain?.({
      name,
      tests: checked({
        name,
        tests
      })
    });
  }
}

/**
 * Runs the tests once the plugin is connected. The build lists this in the generated entry of a test build; plugin
 * code never calls it.
 *
 * @param files - The export of each `.ide-test.ts` file, by the file's name.
 * @returns The feature `runPlugin` attaches.
 * @example
 *   runPlugin({ features: [ideTestsFeature({ greeting: ideTests })] });
 */
export function ideTestsFeature(files: Readonly<Record<string, unknown>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const mode = process.env[IDE_TESTS_ENV];
    if (mode === undefined) {
      return undefined;
    }

    const reportFile = process.env[IDE_TEST_REPORT_ENV];
    function report(line: string) {
      console.error(line);

      if (reportFile !== undefined) {
        appendFileSync(reportFile, `${line}\n`);
      }
    }

    async function runOne({ title, test }: { title: string; test: IdeTests[string] }) {
      const { context, dispose } = createIdeTestContext(link);
      const timeout = new AbortController();
      async function expire() {
        await delay(TEST_TIMEOUT_SECONDS * MS_PER_SECOND, undefined, { signal: timeout.signal });
        throw new Error(`still running after ${TEST_TIMEOUT_SECONDS} seconds`);
      }

      try {
        await Promise.race([test(context), expire()]);
        report(`ok - ${title}`);
        return true;
      } catch (error) {
        report(`not ok - ${title}`);
        const reason = error instanceof Error ? (error.stack ?? error.message) : String(error);
        report(reason.replaceAll(/^/gmu, "  # "));
        return false;
      } finally {
        timeout.abort();
        await dispose();
      }
    }

    async function run(selected: Readonly<Record<string, IdeTests>>) {
      let failed = 0;
      for (const [name, tests] of Object.entries(selected)) {
        for (const [title, test] of Object.entries(tests)) {
          const isPassed = await runOne({
            title: `${name}: ${title}`,
            test
          });
          failed += isPassed ? 0 : 1;
        }
      }

      report(`${IDE_TEST_SUMMARY}${failed}`);
    }

    // One run at a time: the tests share the editor
    let queue: Promise<unknown> = Promise.resolve();
    function enqueue(work: () => Promise<unknown>) {
      queue = queue.then(work).catch((error: unknown) => console.error(error));
    }

    enqueue(async () => {
      await connected;
      const all = Object.entries(files).map(([name, tests]) => [
        name,
        checked({
          name,
          tests
        })
      ]);
      await run(Object.fromEntries(all));
    });

    if (mode === IdeTestMode.RUN) {
      enqueue(() => link.sendMessage(TestingMessageType.IDE_TEST_STEP, { step: IdeTestStep.EXIT }));
    }

    if (mode === IdeTestMode.WATCH) {
      runAgain = ({ name, tests }) => enqueue(() => run({ [name]: tests }));
    }

    return () => {
      runAgain = undefined;
    };
  };
}
