import assert from "node:assert/strict";
import { test } from "node:test";

import { readTestReport } from "#src/cli/test/report.js";
import { runConfigurationKind } from "#src/pipeline/kinds/execution/run-configuration.js";
import { tapReporter } from "#src/pipeline/kinds/execution/tests/tap.js";
import { TestStatus } from "#src/pipeline/kinds/execution/tests/test-results.js";

import { createServiceMessages } from "./service-messages.ts";
import { createTestOutput } from "./test-output.ts";

const TAP = `TAP version 13
# Subtest: math
    # Subtest: adds
    not ok 1 - adds
      ---
      duration_ms: 1.6
      location: 'C:\\\\p\\\\a.test.js:5:3'
      error: |-
        Expected values to be equal

        2 !== 3
      expected: 3
      actual: 2
      ...
    # Subtest: later
    ok 2 - later # SKIP not yet
    1..2
not ok 1 - math
  ---
  duration_ms: 3
  ...
`;

test("reads node's TAP with suites, details and skips", () => {
  const read = tapReporter();
  const results = [...TAP.split("\n"), ""].flatMap(line => read(line) ?? []);
  assert.deepEqual(
    results.map(({ test: name, status }) => [name.join("/"), status]),
    [
      ["math/adds", TestStatus.FAILED],
      ["math/later", TestStatus.SKIPPED],
      ["math", TestStatus.FAILED]
    ]
  );
  const [failure] = results;
  assert.equal(failure?.message, "Expected values to be equal\n\n2 !== 3");
  assert.equal(failure?.file, "C:\\p\\a.test.js");
  assert.equal(failure?.line, 4);
  assert.equal(failure?.durationMs, 2);
});

test("writes the tree by ids, with escapes and the address of each test", () => {
  const messages = createServiceMessages();
  const lines = messages.write({
    test: ["math", "it's [ok]"],
    status: TestStatus.PASSED,
    file: "C:\\p\\a.js",
    line: 2
  });
  assert.equal(
    lines[1],
    `##teamcity[testStarted name='it|'s |[ok|]' nodeId='|["math","it|'s |[ok|]"|]' parentNodeId='|["math"|]' locationHint='intellij-svelte-test://C:/p/a.js::math::it|'s |[ok|]' metainfo='2']`
  );
  assert.match(lines[2] ?? "", /testFinished/u);
  assert.match(messages.finish().join("\n"), /^##teamcity\[testSuiteFinished/u);
});

test("keeps split lines whole and fails what never finished", () => {
  const output = createTestOutput();
  function createReporter() {
    return (line: string) =>
      line === "start a"
        ? {
            test: ["a"],
            status: TestStatus.RUNNING
          }
        : undefined;
  }

  const first = output.read({
    run: "1",
    text: "star",
    isDone: false,
    createReporter
  });
  assert.doesNotMatch(first, /testStarted/u);
  const last = output.read({
    run: "1",
    text: "t a\r\n",
    isDone: true,
    createReporter
  });
  assert.match(last, /^start a\n##teamcity\[testStarted/u);
  assert.match(last, /testFailed .*The run ended before this test did/u);
});

test("a type with tests depends on the test runner and tells the host what it offers", async () => {
  // Only what `plan` reads of a build
  const context: Parameters<typeof runConfigurationKind.plan>[0] = Object.assign(Object.create(null), {
    entrypoint: {
      name: "unit",
      file: "unit.run.ts"
    },
    config: {
      manifest: {
        id: "x"
      }
    },
    readOptions: async () => ({
      tests: {
        rerunFailed: () => ({
          command: "node"
        })
      }
    })
  });
  const planned = await runConfigurationKind.plan(context);
  const { dependencies } = runConfigurationKind.pluginXml([planned]);
  assert.deepEqual(dependencies, ["com.intellij.platform.testRunner"]);
  assert.match(
    runConfigurationKind.hostProperties([planned])["runConfigurations"] ?? "",
    /"tests":\{"hasReporter":false,"canRerunFailed":true\}/u
  );
});

test("the command fails for a failed test and for an IDE that closed early", () => {
  assert.equal(readTestReport("ok - a\n# failed 0\n").exitCode, 0);
  assert.equal(readTestReport("not ok - a\n# failed 1\n").exitCode, 1);
  assert.match(readTestReport("ok - a\n").problem ?? "", /closed before/u);
});
