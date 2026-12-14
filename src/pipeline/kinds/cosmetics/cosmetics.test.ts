import assert from "node:assert/strict";
import { test } from "node:test";

import type { z } from "zod";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { KINDS } from "#src/pipeline/kinds/kinds.js";

import { EDITOR_TAB_COLOR_PROVIDER_CLASS, EDITOR_TABS_PROPERTY, editorTabsKind } from "./editor-tabs.ts";
import { FILE_ICON_PROVIDER_CLASS, FILE_ICONS_PROPERTY, fileIconsKind } from "./file-icons.ts";
import { PROJECT_BADGES_PROPERTY, projectBadgesKind } from "./project-badges.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.cosmetics",
    name: "Cosmetics",
    vendor: {
      name: "Example"
    },
    description: "Looks."
  }
});

const COSMETIC_KINDS = [fileIconsKind, editorTabsKind, projectBadgesKind];

function plan<Schema extends z.ZodType, Planned>({
  kind,
  name,
  table
}: {
  kind: EntrypointKindDefinition<Schema, Planned>;
  name: string;
  table: unknown;
}) {
  const bound = bindKind(kind);
  return bound.plan({
    entrypoints: [
      {
        kind: kind.kind,
        name,
        file: `/app/${name}.${kind.kind}.ts`
      }
    ],
    config: CONFIG,
    exportsOf: async () => ({ [kind.exportName]: table })
  });
}

test("the cosmetic kinds are listed and named by their files", () => {
  for (const { kind, pattern } of COSMETIC_KINDS) {
    assert.ok(
      KINDS.some(listed => listed.kind === kind),
      kind
    );
    assert.ok(!pattern.test(kind), kind);
  }
  assert.ok(fileIconsKind.pattern.test("toy.file-icons"));
  assert.ok(editorTabsKind.pattern.test("tests.tabs"));
  assert.ok(projectBadgesKind.pattern.test("tests.badges"));
});

test("file icons: the IDE's icon stays a name and an image becomes a resource with its dark partner", async () => {
  const { hostProperties, hostFiles, pluginXml, entryModule } = await plan({
    kind: fileIconsKind,
    name: "toy",
    table: {
      "*.toy": "icons/toy.svg",
      "Dockerfile*": "AllIcons.FileTypes.Text"
    }
  });
  assert.deepEqual(JSON.parse(hostProperties[FILE_ICONS_PROPERTY] ?? "[]"), [
    {
      pattern: "*.toy",
      icon: "/icons/fileIcons-toy-0.svg"
    },
    {
      pattern: "Dockerfile*",
      icon: "AllIcons.FileTypes.Text"
    }
  ]);
  assert.deepEqual(hostFiles["src/main/resources/icons/fileIcons-toy-0.svg"], {
    copyFrom: "icons/toy.svg",
    namedBy: "/app/toy.fileIcons.ts"
  });
  assert.deepEqual(hostFiles["src/main/resources/icons/fileIcons-toy-0_dark.svg"], {
    copyFrom: "icons/toy_dark.svg",
    namedBy: "/app/toy.fileIcons.ts",
    isOptional: true
  });
  assert.deepEqual(pluginXml.extensions, [`<fileIconProvider implementation="${FILE_ICON_PROVIDER_CLASS}"/>`]);
  assert.deepEqual(entryModule, {});
});

test("file icons: an icon that is neither the IDE's nor an image names the file and the fix", async () => {
  await assert.rejects(
    plan({
      kind: fileIconsKind,
      name: "toy",
      table: {
        "*.toy": "icons/toy.txt"
      }
    }),
    /AllIcons/u
  );
});

test("a pattern that starts with a slash is refused", async () => {
  await assert.rejects(
    plan({
      kind: fileIconsKind,
      name: "toy",
      table: {
        "/src/*.toy": "AllIcons.A.B"
      }
    }),
    /file pattern/u
  );
});

test("editor tabs: a colour alone is the background, and an empty rule is refused", async () => {
  const { hostProperties, pluginXml } = await plan({
    kind: editorTabsKind,
    name: "tests",
    table: {
      "*.test.ts": "#2e7d32",
      "*.gen.*": {
        tooltip: "Generated"
      }
    }
  });
  assert.deepEqual(JSON.parse(hostProperties[EDITOR_TABS_PROPERTY] ?? "[]"), [
    {
      pattern: "*.test.ts",
      color: "#2e7d32"
    },
    {
      pattern: "*.gen.*",
      tooltip: "Generated"
    }
  ]);
  assert.ok(pluginXml.extensions?.some(line => line.includes(EDITOR_TAB_COLOR_PROVIDER_CLASS)));
  await assert.rejects(
    plan({
      kind: editorTabsKind,
      name: "tests",
      table: {
        "*.ts": {}
      }
    }),
    /color, a tooltip/u
  );
  await assert.rejects(
    plan({
      kind: editorTabsKind,
      name: "tests",
      table: {
        "*.ts": "green"
      }
    }),
    /#rrggbb/u
  );
});

test("project badges: a text alone is the badge", async () => {
  const { hostProperties } = await plan({
    kind: projectBadgesKind,
    name: "tests",
    table: {
      "*.test.ts": "test",
      generated: {
        text: "gen",
        color: "#8d6e63"
      }
    }
  });
  assert.deepEqual(JSON.parse(hostProperties[PROJECT_BADGES_PROPERTY] ?? "[]"), [
    {
      pattern: "*.test.ts",
      text: "test"
    },
    {
      pattern: "generated",
      text: "gen",
      color: "#8d6e63"
    }
  ]);
});

test("file icons: a computed provider is asked in Node, beside the tables the host reads", async () => {
  const planned = await plan({
    kind: fileIconsKind,
    name: "status",
    table: {
      filePatterns: ["*.json"],
      run: () => null
    }
  });
  assert.deepEqual(JSON.parse(planned.hostProperties["icons"] ?? ""), [
    {
      provider: "status",
      filePatterns: ["*.json"]
    }
  ]);
  assert.equal(planned.hostProperties[FILE_ICONS_PROPERTY], undefined);
  assert.equal(planned.pluginXml.extensions?.length, 1);
  assert.ok(planned.entryModule.isProvidedByDevelopment);
  assert.match(planned.entryModule.features?.[0] ?? "", /^iconProviderFeature/u);
});

test("file icons: a provider without filePatterns says what to write", async () => {
  await assert.rejects(
    plan({
      kind: fileIconsKind,
      name: "status",
      table: {
        run: () => null
      }
    }),
    /filePatterns/u
  );
});
