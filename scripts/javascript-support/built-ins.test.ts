import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ModuleFormat } from "#src/dev/native/module-format.js";

import { Support } from "./built-ins/built-in.ts";
import { BUILT_INS } from "./built-ins/table.ts";
import { runBuild } from "./paths/build.ts";
import { runDevelopment } from "./paths/development.ts";
import { failuresOf } from "./paths/failures.ts";
import { runFromSource, SourceProgram } from "./paths/from-source.ts";
import { SourceKind, sources } from "./paths/sources.ts";
import { checkTypes, TypeChecker } from "./paths/types.ts";

// Every built-in with a source of its own answers in a bundle, in a development run and where a build reads the
// entrypoints, and TypeScript knows it. One that nothing brings along (`Temporal`) is only checked for its types.

const RUN = sources({
  features: BUILT_INS.filter(({ support }) => support !== Support.GAP),
  kinds: [SourceKind.TYPESCRIPT, SourceKind.COMPONENT_TYPESCRIPT]
});
const CHECKED = sources({
  features: BUILT_INS,
  kinds: [SourceKind.TYPESCRIPT, SourceKind.COMPONENT_TYPESCRIPT]
});
const MODULES = RUN.filter(({ kind }) => kind === SourceKind.TYPESCRIPT);

describe("every finished built-in", { concurrency: 2 }, () => {
  it("answers in a bundle, whatever the Node that runs it lacks", async () => {
    const { reports, log } = await runBuild({
      files: RUN,
      isMinified: true
    });
    const failures = failuresOf({
      files: RUN,
      reports
    });
    assert.deepEqual(failures, [], log.slice(0, 20).join("\n"));
  });

  it("answers in a development run", async () => {
    const { reports, log } = await runDevelopment({
      files: RUN,
      format: ModuleFormat.FUNCTION
    });
    const failures = failuresOf({
      files: RUN,
      reports
    });
    assert.deepEqual(failures, [], log.slice(0, 20).join("\n"));
  });

  for (const program of [SourceProgram.CONFIG, SourceProgram.ENTRYPOINTS]) {
    it(`answers where a build reads the ${program}`, async () => {
      const { reports, log } = await runFromSource({
        files: MODULES,
        program
      });
      const failures = failuresOf({
        files: MODULES,
        reports
      });
      assert.deepEqual(failures, [], log.slice(0, 20).join("\n"));
    });
  }

  for (const [name, checker] of Object.entries(TypeChecker)) {
    it(`has its types with ${name}`, () => {
      const lines = checkTypes({
        files: CHECKED,
        checker
      });
      assert.deepEqual(lines, []);
    });
  }
});
