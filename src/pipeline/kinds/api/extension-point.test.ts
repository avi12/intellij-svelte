import assert from "node:assert/strict";
import { test } from "node:test";

import { configSchema } from "#src/entrypoints/options.js";
import { PointType } from "#src/extensions/point/point-type.js";
import { ExtensionPointArea } from "#src/manifest/declarative.js";
import { planDeclared } from "#src/manifest/plan.js";
import { splitForDevelopment } from "#src/pipeline/descriptor/dev/dev-descriptor.js";
import { withEntrypointPoints } from "#src/pipeline/descriptor/own-points.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";

import { extensionPointKind } from "./extension-point.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example.my-greetings",
    name: "Greetings",
    vendor: {
      name: "Example"
    },
    description: "Greets."
  }
});
const FILE = "src/main/kotlin/com/example/my_greetings/Greeter.kt";
const GREET = {
  greet: {
    parameters: [
      {
        name: "object",
        type: PointType.STRING
      }
    ],
    returns: PointType.STRING_LIST
  },
  reset: {}
};

function planPoints(points: Readonly<Record<string, unknown>>) {
  return bindKind(extensionPointKind).plan({
    entrypoints: Object.keys(points).map(file => ({
      kind: extensionPointKind.kind,
      name: file,
      file: `/app/${file}.point.ts`
    })),
    config: CONFIG,
    async exportsOf(file) {
      return { point: Object.entries(points).find(([name]) => file === `/app/${name}.point.ts`)?.[1] };
    }
  });
}

/** The descriptor of a development run for these points, as its contributions. */
async function contributionsOf(points: Readonly<Record<string, unknown>>) {
  const plan = await planPoints(points);
  const declared = planDeclared({
    config: withEntrypointPoints({
      config: CONFIG,
      plan: [plan]
    }),
    root: "."
  });
  return splitForDevelopment({
    pluginXml: `<idea-plugin>\n  <id>${CONFIG.manifest.id}</id>\n${declared.lines.join("\n")}\n</idea-plugin>\n`,
    facts: {
      pointOf: () => undefined,
      topicOf: () => undefined
    }
  });
}

test("a point gets a Kotlin interface in the package of the plugin's id, and a dynamic declaration", async () => {
  const plan = await planPoints({
    greeters: {
      name: "greeter",
      methods: GREET
    }
  });
  const file = plan.hostFiles[FILE];
  assert.ok(file !== undefined && "content" in file);
  assert.match(file.content, /^package com\.example\.my_greetings\n/u);
  assert.match(
    file.content,
    /interface Greeter \{\n  fun greet\(`object`: String\): List<String>\n  fun reset\(\)\n\}/u
  );
  assert.deepEqual(plan.pluginXml.extensionPoints, [
    {
      name: "greeter",
      interface: "com.example.my_greetings.Greeter",
      isDynamic: true
    }
  ]);
});

test("a development jar keeps the point, which the host may withdraw once it changes or is removed", async () => {
  const point = {
    name: "greeter",
    methods: GREET
  };
  const before = await contributionsOf({ greeters: point });
  // A plugin that extends the point looks it up as it loads, before the host could register it
  assert.match(before.pluginXml, /<extensionPoint name="greeter"/u);
  assert.equal(before.contributions.length, 1);
  assert.equal(before.contributions[0]?.isStatic, true);
  assert.match(before.contributions[0]?.xml ?? "", /interface="com\.example\.my_greetings\.Greeter"/u);

  const moved = await contributionsOf({
    greeters: {
      ...point,
      area: ExtensionPointArea.PROJECT
    }
  });
  assert.notEqual(moved.contributions[0]?.xml, before.contributions[0]?.xml);

  const removed = await contributionsOf({});
  assert.deepEqual(removed.contributions, []);
  assert.doesNotMatch(removed.pluginXml, /extensionPoint/u);
});

test("mistakes name the file or the key and the fix", async () => {
  await assert.rejects(planPoints({ greeters: undefined }), /defineExtensionPoint/u);
  await assert.rejects(
    planPoints({
      greeters: {
        name: "greeter",
        methods: {}
      }
    }),
    /at least one method/u
  );
  const same = {
    name: "greeter",
    methods: GREET
  };
  await assert.rejects(
    planPoints({
      one: same,
      two: same
    }),
    /two\.point\.ts and .*one\.point\.ts/u
  );
  const plan = await planPoints({ greeters: same });
  const config = {
    ...CONFIG,
    declarative: {
      extensionPoints: [
        {
          name: "greeter",
          interface: "a.B",
          isDynamic: true
        }
      ]
    }
  };
  assert.throws(
    () =>
      withEntrypointPoints({
        config,
        plan: [plan]
      }),
    /remove it from the config/u
  );
});
