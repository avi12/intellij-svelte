import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import { configSchema } from "#src/entrypoints/options.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import { splitForDevelopment } from "#src/toolchain/descriptor/descriptor.js";

import { RUN_CONFIGURATIONS_PROPERTY, runConfigurationKind } from "./run-configuration.ts";

const CONFIG = configSchema.parse({
  manifest: {
    id: "com.example",
    name: "Runner",
    vendor: {
      name: "Example"
    },
    description: "Runs things."
  }
});
const base = { run: () => ({ command: "node" }) };

function planOf(definitions: Readonly<Record<string, object>>) {
  return bindKind(runConfigurationKind).plan({
    entrypoints: Object.keys(definitions).map(name => ({
      kind: runConfigurationKind.kind,
      name,
      file: name
    })),
    config: CONFIG,
    exportsOf: async file => ({ default: definitions[file] })
  });
}

test("a run entrypoint is a configuration type with a class of its own, and a producer when it has one", async () => {
  const plan = await planOf({
    "my-script": {
      ...base,
      name: "Script",
      producer: {
        filePatterns: ["package.json"],
        produce: () => null
      }
    }
  });
  const [type, producer] = plan.pluginXml.extensions ?? [];
  assert.match(type ?? "", /<configurationType implementation="[\w.]+\.MyScriptRunConfigurationType"/u);
  assert.match(producer ?? "", /<runConfigurationProducer implementation="[\w.]+\.MyScriptRunConfigurationProducer"/u);
  assert.equal(Object.keys(plan.hostFiles).length, 2);
  assert.deepEqual(JSON.parse(plan.hostProperties[RUN_CONFIGURATIONS_PROPERTY] ?? ""), [
    {
      type: "my-script",
      id: "com.example.run.my-script",
      name: "Script",
      description: "Script",
      filePatterns: ["package.json"],
      exportName: "default"
    }
  ]);
});

// What `dev` makes of an edit: new or removed extension lines the host registers or disposes itself, changed
// properties it reads again, and classes the hot-swap agent defines. None of these is in the jar's descriptor.
test("adding, editing and removing a run configuration all apply to a running IDE", async () => {
  const one = await planOf({ a: base });
  const two = await planOf({
    a: base,
    b: base
  });
  const renamed = await planOf({
    a: {
      ...base,
      name: "Renamed"
    }
  });
  const none = await planOf({});

  const split = splitForDevelopment({
    pluginXml: `<idea-plugin>
<extensions defaultExtensionNs="com.intellij">
${two.pluginXml.extensions?.join("") ?? ""}</extensions>
</idea-plugin>`,
    facts: {
      // Both points are dynamic in the IDE (`dynamic="true"` where the platform declares them)
      pointOf: name => ({
        name,
        area: "application",
        isDynamic: true,
        declaringPlugin: "com.intellij",
        kind: "interface",
        attributes: [],
        apiStatus: [],
        uses: 0
      }),
      topicOf: () => undefined
    }
  });
  assert.equal(split.contributions.length, 2);
  assert.ok(split.contributions.every(({ isStatic }) => !isStatic));
  assert.doesNotMatch(split.pluginXml, /configurationType/u);

  assert.equal(Object.keys(two.hostFiles).length, Object.keys(one.hostFiles).length + 1);
  assert.deepEqual(renamed.pluginXml, one.pluginXml);
  assert.deepEqual(renamed.hostFiles, one.hostFiles);
  assert.notDeepEqual(renamed.hostProperties, one.hostProperties);
  assert.deepEqual(none.pluginXml.extensions, []);
  assert.deepEqual(none.hostFiles, {});
});

test("an option without a default fails the build, naming the file and the fix", async () => {
  await assert.rejects(
    planOf({
      "a.run.ts": {
        ...base,
        options: z.object({ script: z.string() })
      }
    }),
    /a\.run\.ts: [\s\S]*every option needs a default/u
  );
});

// A `debug` added to a type, edited or removed: extension lines the host registers or disposes, a generated
// breakpoint type the hot-swap agent defines, and the file patterns it reads again.
test("adding, editing and removing a debugger applies to a running IDE", async () => {
  function debugging(pattern: string) {
    return planOf({
      a: {
        ...base,
        debug: {
          filePatterns: [pattern],
          start: () => ({
            adapter: {
              command: "adapter"
            }
          })
        }
      }
    });
  }

  const without = await planOf({ a: base });
  const added = await debugging("*.py");
  const edited = await debugging("*.rb");
  const lines = added.pluginXml.extensions?.join("") ?? "";
  assert.match(lines, /<programRunner implementation="[\w.]+\.HostDebugRunner"/u);
  assert.match(lines, /<xdebugger\.breakpointType implementation="[\w.]+\.ABreakpointType"/u);
  assert.equal(Object.keys(added.hostFiles).length, Object.keys(without.hostFiles).length + 1);
  assert.deepEqual(edited.pluginXml, added.pluginXml);
  assert.deepEqual(edited.hostFiles, added.hostFiles);
  assert.notDeepEqual(edited.hostProperties, added.hostProperties);
});
