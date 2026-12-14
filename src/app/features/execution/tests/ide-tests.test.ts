import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import type { PluginFeatureContext } from "#src/app/feature.js";
import {
  IDE_TEST_REPORT_ENV,
  IDE_TESTS_ENV,
  IdeTestMode,
  type IdeTests
} from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";
import { ideTestKind } from "#src/pipeline/kinds/execution/tests/ide-test.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { IdeTestStep } from "#src/protocol/areas/execution/testing.js";

import { ideTestsFeature, replaceIdeTestsInDevelopment } from "./ide-tests.ts";

async function until(isDone: () => boolean) {
  while (!isDone()) {
    await delay(5);
  }
}

test("runs the tests in the IDE, reruns an edited file and cleans up", async context => {
  const folder = mkdtempSync(path.join(tmpdir(), "ide-tests-"));
  const report = path.join(folder, "report.tap");
  process.env[IDE_TESTS_ENV] = IdeTestMode.WATCH;
  process.env[IDE_TEST_REPORT_ENV] = report;
  context.mock.method(console, "error", () => {});
  context.after(() => {
    delete process.env[IDE_TESTS_ENV];
    delete process.env[IDE_TEST_REPORT_ENV];
    rmSync(folder, {
      recursive: true,
      force: true
    });
  });
  const steps: string[] = [];
  const link = {
    async sendMessage(type: string, data?: { step: string }) {
      if (type === EditorMessageType.READ_PROJECT_INFO) {
        return { basePath: folder };
      }

      steps.push(data?.step ?? type);
      return data?.step === IdeTestStep.COMPLETIONS ? { items: ["TODO"] } : null;
    }
  };
  const tests: IdeTests = {
    async completes({ openFile }) {
      const file = await openFile({
        name: "a.todo",
        text: "TO<caret>"
      });
      assert.deepEqual(await file.complete(), ["TODO"]);
    }
  };
  function read() {
    try {
      return readFileSync(report, "utf8");
    } catch {
      return "";
    }
  }

  const feature = ideTestsFeature({ todo: tests });
  // Only what the feature reads of a plugin's context
  const pluginContext: PluginFeatureContext = Object.assign(Object.create(null), {
    link,
    connected: Promise.resolve(undefined)
  });
  const detach = feature(pluginContext);
  await until(() => read().includes("# failed 0"));
  assert.match(read(), /^ok - todo: completes$/mu);
  assert.deepEqual(steps, [IdeTestStep.OPEN, IdeTestStep.COMPLETE, IdeTestStep.COMPLETIONS, IdeTestStep.CLOSE]);

  replaceIdeTestsInDevelopment({
    name: "todo",
    tests: {
      breaks() {
        throw new Error("no");
      }
    }
  });
  await until(() => read().includes("# failed 1"));
  assert.match(read(), /^not ok - todo: breaks$/mu);
  detach?.();
});

test("only a test build carries the tests", () => {
  const planned = {
    name: "todo",
    file: "/p/todo.ide-test.ts",
    isIncluded: false
  };
  assert.deepEqual(ideTestKind.entryModule([planned]), {});
  assert.deepEqual(ideTestKind.pluginXml([planned]), {});
});
