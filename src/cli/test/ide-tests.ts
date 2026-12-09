// `intellij-svelte test`: builds the plugin with its tests, runs it in the test IDE and reads what it reported.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { Arguments } from "#src/cli/arguments.js";
import { IDE_HOME_VARIABLE } from "#src/metadata/loader.js";
import { resolveIdeHome } from "#src/pipeline/environment/ide-home.js";
import { testIdeFolder } from "#src/pipeline/environment/test-ide.js";
import { TEST_IDE_PROPERTY } from "#src/pipeline/host/host-contract.js";
import { GradleTask, runGradle } from "#src/pipeline/host/host-project.js";
import {
  IDE_TEST_REPORT_ENV,
  IDE_TESTS_ENV,
  IdeTestMode
} from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";
import { prepareProject } from "#src/pipeline/project.js";

import { readTestReport } from "./report.ts";

/** Runs every test once in the test IDE; the exit code says whether all passed. */
export async function runIdeTests(values: Arguments["values"]) {
  const ide = resolveIdeHome({ flag: values.ide });
  const folder = mkdtempSync(path.join(tmpdir(), "intellij-svelte-test-"));
  const reportFile = path.join(folder, "report.tap");
  // Read by the build (the tests are bundled) and, through Gradle and the IDE, by the running plugin
  process.env[IDE_TESTS_ENV] = IdeTestMode.RUN;
  process.env[IDE_TEST_REPORT_ENV] = reportFile;
  process.env[IDE_HOME_VARIABLE] = ide.home;
  try {
    const { hostDirectory, properties } = await prepareProject({
      root: values.root,
      isMinified: false,
      isDevelopment: false,
      isPrebuilt: true
    });
    await runGradle({
      hostDirectory,
      task: GradleTask.RUN_IDE,
      properties: {
        ...properties,
        ideHome: ide.home,
        [TEST_IDE_PROPERTY]: testIdeFolder({ ideHome: ide.home })
      },
      ideHome: ide.home,
      taskArguments: [`"--args='${path.resolve(values.open ?? values.root)}'"`]
    });
    const report = readFileSync(reportFile, {
      encoding: "utf8",
      flag: "a+"
    });
    console.log(report);
    const { exitCode, problem } = readTestReport(report);
    if (problem !== undefined) {
      console.error(problem);
    }

    process.exitCode = exitCode;
  } finally {
    rmSync(folder, {
      recursive: true,
      force: true
    });
  }
}
