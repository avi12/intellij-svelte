import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ModuleFormat } from "#src/dev/native/module-format.js";

import { runBuild } from "./paths/build.ts";
import { runDevelopment } from "./paths/development.ts";
import { EDITED_VERSION, failuresOf, FIRST_VERSION } from "./paths/failures.ts";
import { runFromSource, SourceProgram } from "./paths/from-source.ts";
import { MODULE_PLACE, SourceKind, sources } from "./paths/sources.ts";
import { checkTypes, TypeChecker } from "./paths/types.ts";

// Every finished syntax feature, in every kind of file, on every path that runs or checks a plugin's code. A feature a
// path does not take says so in the table (`typeGap`), and has to fail there: one that works again fails
// this test until its reason is taken out.

const FILES = sources();
const SCRIPTS: ReadonlySet<string> = new Set([SourceKind.TYPESCRIPT, SourceKind.JAVASCRIPT]);

function assertNone({ failures, log }: { failures: readonly string[]; log: readonly string[] }) {
  assert.deepEqual(failures, [], log.slice(0, 20).join("\n"));
}

describe("every finished syntax feature runs", { concurrency: 2 }, () => {
  for (const format of Object.values(ModuleFormat)) {
    it(`in development, ${format} format, and again after an edit of its file`, async () => {
      const { reports, log } = await runDevelopment({
        files: FILES,
        format
      });
      const failures = failuresOf({
        files: FILES,
        reports,
        versions: [FIRST_VERSION, EDITED_VERSION]
      });
      assertNone({
        failures,
        log
      });
    });
  }

  for (const isMinified of [false, true]) {
    it(`in a ${isMinified ? "minified " : ""}bundle`, async () => {
      const { reports, log } = await runBuild({
        files: FILES,
        isMinified
      });
      assertNone({
        failures: failuresOf({
          files: FILES,
          reports
        }),
        log
      });
    });
  }

  it("where a build reads the entrypoints", async () => {
    const { reports, log } = await runFromSource({
      files: FILES,
      program: SourceProgram.ENTRYPOINTS
    });
    const failures = failuresOf({
      files: FILES,
      reports,
      isExpected: key => !key.includes(": ") || key.endsWith(`: ${MODULE_PLACE}`)
    });
    assertNone({
      failures,
      log
    });
  });

  for (const program of [SourceProgram.TESTS, SourceProgram.CONFIG]) {
    it(`from its file, as ${program} do`, async () => {
      const wanted = program === SourceProgram.CONFIG ? FILES.filter(({ kind }) => SCRIPTS.has(kind)) : FILES;
      const { reports, log } = await runFromSource({
        files: wanted,
        program
      });
      assertNone({
        failures: failuresOf({
          files: wanted,
          reports
        }),
        log
      });
    });
  }
});

describe("every finished syntax feature checks", { concurrency: 2 }, () => {
  for (const [name, checker] of Object.entries(TypeChecker)) {
    it(`with ${name}`, () => {
      const lines = checkTypes({
        // Without the ones it refuses: a checker that finds wrong syntax says nothing of the types
        files: FILES.filter(({ feature }) => feature.typeGap === undefined),
        checker
      });
      assert.deepEqual(lines, []);
    });
  }

  it("and one with a reason not to is refused by one of them", () => {
    const gaps = FILES.filter(({ feature, kind }) => feature.typeGap !== undefined && kind === SourceKind.TYPESCRIPT);
    const lines = Object.values(TypeChecker).flatMap(checker =>
      checkTypes({
        files: gaps,
        checker
      })
    );
    for (const { file, feature } of gaps) {
      assert.ok(
        lines.some(line => line.includes(file)),
        `${feature.title} checks: take its typeGap out`
      );
    }
  });
});
