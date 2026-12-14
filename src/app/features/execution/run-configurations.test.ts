import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "zod";

import { defineRunConfiguration } from "#src/entrypoints/run.js";
import { RunMessageType } from "#src/protocol/areas/execution/run.js";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import ScriptEditor from "./fixtures/ScriptEditor.svelte";
import { replaceRunConfigurationInDevelopment, runConfigurationsFeature } from "./run-configurations.ts";

const SURFACE = "run:script#0";
const options = z.object({
  script: z.string().default("dev"),
  isWatching: z.boolean().default(false)
});
const script = defineRunConfiguration({
  options,
  editor: ScriptEditor,
  validate: ({ script }) => (script === "" ? "Choose a script" : undefined),
  run: ({ options: { script }, projectPath }) => ({
    command: "npm",
    args: ["run", script],
    ...(projectPath !== null && {
      cwd: projectPath
    })
  }),
  producer: {
    filePatterns: ["package.json"],
    produce: ({ path }) => (path.endsWith("package.json") ? { name: "dev" } : null)
  }
});

function startScripts(stored: Record<string, string | boolean> = {}) {
  return createFakeIde({
    features: [runConfigurationsFeature({ script })],
    answers: {
      [RunMessageType.CHANGE_RUN_EDITOR]() {},
      [RunMessageType.READ_RUN_EDITOR]: () => ({
        type: "script",
        options: stored
      })
    }
  });
}

async function runCommand({
  ide,
  stored
}: {
  ide: Awaited<ReturnType<typeof startScripts>>;
  stored: Record<string, string>;
}) {
  return ide.host.sendMessage(RunMessageType.RUN_COMMAND, {
    type: "script",
    options: stored,
    projectPath: "/project"
  });
}

test("run is given the stored options, with the default for each one missing or no longer fitting", async () => {
  const ide = await startScripts();
  const kept = await runCommand({
    ide,
    stored: {
      script: "build",
      isWatching: "yes"
    }
  });
  assert.deepEqual(kept, {
    command: "npm",
    args: ["run", "build"],
    cwd: "/project"
  });
  await assert.rejects(
    runCommand({
      ide,
      stored: {
        script: ""
      }
    }),
    /Choose a script/u
  );
  await ide.stop();
});

test("a producer offers a configuration with every option, or nothing", async () => {
  const ide = await startScripts();
  function ask(path: string) {
    return ide.host.sendMessage(RunMessageType.PRODUCE_RUN_CONFIGURATION, {
      type: "script",
      path,
      projectPath: null
    });
  }

  assert.deepEqual(await ask("/project/package.json"), {
    produced: {
      name: "dev",
      options: {
        script: "dev",
        isWatching: false
      }
    }
  });
  assert.deepEqual(await ask("/project/readme.md"), { produced: null });
  await ide.stop();
});

test("the editor mounts with the stored options, reports edits and not what the host resets", async () => {
  const ide = await startScripts({ script: "lint" });
  await ide.openSurface(SURFACE);
  await ide.settle();
  const field = ide.ops.find(operation => operation.op === OpKind.CREATE && operation.tag === Tag.TEXT_FIELD);
  assert.ok(field?.op === OpKind.CREATE, "no text field was made");
  function changes() {
    return ide.sent(RunMessageType.CHANGE_RUN_EDITOR);
  }

  assert.deepEqual(changes(), [
    {
      surface: SURFACE,
      options: {
        script: "lint",
        isWatching: false
      },
      problem: null,
      isEdit: false
    }
  ]);
  await ide.fireEvent({
    id: field.id,
    name: "input",
    payload: {
      value: ""
    }
  });
  assert.deepEqual(changes().at(-1), {
    surface: SURFACE,
    options: {
      script: "",
      isWatching: false
    },
    problem: "Choose a script",
    isEdit: true
  });
  await ide.host.sendMessage(RunMessageType.RESET_RUN_EDITOR, {
    surface: SURFACE,
    options: {
      script: "test"
    }
  });
  await ide.settle();
  assert.equal(z.object({ isEdit: z.boolean() }).parse(changes().at(-1)).isEdit, false);
  await ide.closeSurface(SURFACE);
  await ide.stop();
});

// The `dev` paths in the running Node process: an edit replaces the definition in place, and an added or removed
// file runs the entry again, which registers exactly what it now lists.
test("under dev a run configuration is edited in place, and added or removed by the next run of the entry", async () => {
  const before = await startScripts();
  replaceRunConfigurationInDevelopment({
    type: "script",
    definition: defineRunConfiguration({ run: () => ({ command: "bun" }) })
  });
  replaceRunConfigurationInDevelopment({
    type: "script",
    definition: undefined
  });
  const edited = await runCommand({
    ide: before,
    stored: {}
  });
  assert.equal(edited.command, "bun");
  await before.stop();

  const added = await createFakeIde({
    features: [
      runConfigurationsFeature({
        script,
        other: script
      })
    ]
  });
  function ask(type: string) {
    return added.host.sendMessage(RunMessageType.RUN_COMMAND, {
      type,
      options: {},
      projectPath: null
    });
  }

  assert.equal((await ask("other")).command, "npm");
  await added.stop();

  const removed = await startScripts();
  await assert.rejects(
    removed.host.sendMessage(RunMessageType.RUN_COMMAND, {
      type: "other",
      options: {},
      projectPath: null
    }),
    /no run configuration "other"/u
  );
  await removed.stop();
});
