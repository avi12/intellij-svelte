import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { TEST_FILES_PROPERTY, testFilesKind } from "./tests/test-files.ts";
import { RUN_ANYTHING_PROPERTY, runAnythingKind } from "./tools/run-anything.ts";
import { SERVICES_PROPERTY, servicesKind } from "./tools/services.ts";

const config = configSchema.parse({
  manifest: {
    id: "com.example.p",
    name: "P",
    vendor: {
      name: "Example"
    },
    description: "Helps."
  }
});

async function planOf({
  kind,
  name,
  extension,
  exported
}: {
  kind: Parameters<typeof bindKind>[0];
  name: string;
  extension: string;
  exported: Readonly<Record<string, unknown>>;
}) {
  const bound = bindKind(kind);
  return bound.plan({
    entrypoints: [
      {
        kind: bound.kind,
        name,
        file: `/app/entrypoints/${name}.${extension}.ts`
      }
    ],
    config,
    exportsOf: async () => exported
  });
}

test("a tests provider says which of its functions it has and which files are tests, by default *.test.* and *.spec.*", async () => {
  const planned = await planOf({
    kind: testFilesKind,
    name: "unit",
    extension: "tests",
    exported: {
      tests: {
        filePatterns: ["*.ts"],
        findTests: () => []
      }
    }
  });
  assert.deepEqual(JSON.parse(planned.hostProperties?.[TEST_FILES_PROPERTY] ?? "null"), [
    {
      provider: "unit",
      filePatterns: ["*.ts"],
      testPatterns: ["*.test.*", "*.spec.*"],
      canFindTests: true,
      canFindSubject: false,
      canCreateTest: false
    }
  ]);
  assert.match(planned.pluginXml.extensions?.join("\n") ?? "", /testFinder[\s\S]*testCreator/u);
});

test("a tests provider with none of findTests, findSubject or createTest is refused", async () => {
  await assert.rejects(
    planOf({
      kind: testFilesKind,
      name: "unit",
      extension: "tests",
      exported: {
        tests: {
          filePatterns: ["*.ts"]
        }
      }
    }),
    /findTests, findSubject or createTest/u
  );
});

test("Run Anything takes the entrypoint's name as its prefix and the plugin's name as its heading by default", async () => {
  const planned = await planOf({
    kind: runAnythingKind,
    name: "deploy",
    extension: "run-anything",
    exported: {
      runAnything: {
        run: () => undefined
      }
    }
  });
  assert.deepEqual(JSON.parse(planned.hostProperties?.[RUN_ANYTHING_PROPERTY] ?? "null"), [
    {
      provider: "deploy",
      filePatterns: [],
      prefix: "deploy",
      title: "P",
      canSuggest: false
    }
  ]);
  await assert.rejects(
    planOf({
      kind: runAnythingKind,
      name: "deploy",
      extension: "run-anything",
      exported: {
        runAnything: {
          prefix: "two words",
          run: () => undefined
        }
      }
    }),
    /one word/u
  );
});

test("a services group has a class of its own, and an edit of its title changes only the property", async () => {
  async function planned(title: string) {
    return planOf({
      kind: servicesKind,
      name: "dev-servers",
      extension: "services",
      exported: {
        services: {
          title,
          items: () => []
        }
      }
    });
  }

  const first = await planned("Servers");
  const edited = await planned("Dev servers");
  assert.match(first.pluginXml.extensions?.join("\n") ?? "", /serviceViewContributor.*DevServersServices/u);
  assert.deepEqual(Object.keys(first.hostFiles ?? {}).length, 1);
  assert.deepEqual(edited.hostFiles, first.hostFiles);
  assert.deepEqual(JSON.parse(edited.hostProperties?.[SERVICES_PROPERTY] ?? "null"), [
    {
      provider: "dev-servers",
      title: "Dev servers",
      canOpen: false
    }
  ]);
});
