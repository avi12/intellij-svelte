// Debugs the example's toy program with its real adapter process, driven as the IDE's debugger drives it.

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import { z } from "zod";

import { defineRunConfiguration } from "#src/entrypoints/run.js";
import { DebugCommand } from "#src/protocol/areas/execution/debug.js";
import { DebugMessageType } from "#src/protocol/areas/execution/debug.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { runConfigurationsFeature } from "./run-configurations.ts";

const ADAPTER = fileURLToPath(new URL("../../../../examples/runner-mini/public/steps-adapter.mjs", import.meta.url));
const WAIT_MS = 20;
const WAIT_ATTEMPTS = 500;
const SESSION = "1";

const steps = defineRunConfiguration({
  options: z.object({
    program: z.string().default("")
  }),
  run: () => ({ command: "node" }),
  debug: {
    filePatterns: ["*.steps"],
    start: ({ options: { program } }) => ({
      adapter: {
        command: process.execPath,
        args: [ADAPTER]
      },
      arguments: {
        program
      }
    })
  }
});

function startPlugin() {
  return createFakeIde({
    features: [runConfigurationsFeature({ steps })],
    answers: {
      [DebugMessageType.DEBUG_OUTPUT]() {},
      [DebugMessageType.DEBUG_STOPPED]() {},
      [DebugMessageType.DEBUG_CONTINUED]() {},
      [DebugMessageType.DEBUG_ENDED]() {}
    }
  });
}

async function until<Found>(find: () => Found | undefined) {
  for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt += 1) {
    const found = find();
    if (found !== undefined) {
      return found;
    }

    await delay(WAIT_MS);
  }

  throw new Error("what the test waits for never came");
}

test("a session stops at a breakpoint, shows variables, steps, prints and ends", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "steps-"));
  const program = path.join(folder, "demo.steps");
  await writeFile(program, "total = 4\nother = 5\nprint total\n");
  const ide = await startPlugin();
  const sessionId = SESSION;
  function stops() {
    return ide.sent(DebugMessageType.DEBUG_STOPPED);
  }

  const started = await ide.host.sendMessage(DebugMessageType.START_DEBUG_SESSION, {
    sessionId,
    type: "steps",
    options: {
      program
    },
    projectPath: folder,
    breakpoints: [
      {
        path: program,
        breakpoints: [
          {
            line: 1
          }
        ]
      }
    ]
  });
  assert.equal(started.canSetVariables, true);
  assert.deepEqual(started.files, [
    {
      path: program,
      breakpoints: [
        {
          line: 1,
          isVerified: true
        }
      ]
    }
  ]);

  const stop = z.object({ frames: z.array(z.object({ line: z.number() })) }).parse(await until(() => stops()[0]));
  assert.equal(stop.frames[0]?.line, 1);
  const { scopes } = await ide.host.sendMessage(DebugMessageType.READ_DEBUG_SCOPES, {
    sessionId,
    frameId: 1
  });
  const { variables } = await ide.host.sendMessage(DebugMessageType.READ_DEBUG_VARIABLES, {
    sessionId,
    reference: scopes[0]?.reference ?? 0
  });
  assert.deepEqual(variables, [
    {
      name: "total",
      value: "4",
      type: "number",
      reference: 0
    }
  ]);
  await assert.rejects(
    ide.host.sendMessage(DebugMessageType.EVALUATE_IN_DEBUG_SESSION, {
      sessionId,
      frameId: 1,
      expression: "missing"
    }),
    /missing is not defined/u
  );
  const changed = await ide.host.sendMessage(DebugMessageType.SET_DEBUG_VARIABLE, {
    sessionId,
    reference: scopes[0]?.reference ?? 0,
    name: "total",
    value: "7"
  });
  assert.deepEqual(changed, {
    name: "total",
    value: "7",
    type: "number",
    reference: 0
  });
  await assert.rejects(
    ide.host.sendMessage(DebugMessageType.SET_DEBUG_VARIABLE, {
      sessionId,
      reference: scopes[0]?.reference ?? 0,
      name: "total",
      value: "seven"
    }),
    /seven is not a number/u
  );

  function control(command: DebugCommand) {
    return ide.host.sendMessage(DebugMessageType.CONTROL_DEBUG_SESSION, {
      sessionId,
      command,
      threadId: 1
    });
  }

  await control(DebugCommand.STEP_OVER);
  await until(() => stops()[1]);
  await control(DebugCommand.RESUME);
  await until(() => ide.sent(DebugMessageType.DEBUG_ENDED)[0]);
  assert.match(JSON.stringify(ide.sent(DebugMessageType.DEBUG_OUTPUT)), /"7\\n"/u);
  await ide.stop();
  await rm(folder, { recursive: true });
});

// An edit that runs the plugin's entry again must not end the program being debugged.
test("a session outlives a development run of the plugin, and the next run answers for it", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "steps-"));
  const program = path.join(folder, "demo.steps");
  await writeFile(program, "a = 1\nb = 2\n");
  const before = await startPlugin();
  await before.host.sendMessage(DebugMessageType.START_DEBUG_SESSION, {
    sessionId: SESSION,
    type: "steps",
    options: {
      program
    },
    projectPath: null,
    breakpoints: [
      {
        path: program,
        breakpoints: [
          {
            line: 1
          }
        ]
      }
    ]
  });
  await until(() => before.sent(DebugMessageType.DEBUG_STOPPED)[0]);
  await before.stop();

  const after = await startPlugin();
  const value = await after.host.sendMessage(DebugMessageType.EVALUATE_IN_DEBUG_SESSION, {
    sessionId: SESSION,
    frameId: 1,
    expression: "a"
  });
  assert.equal(value.value, "1");
  await after.host.sendMessage(DebugMessageType.CONTROL_DEBUG_SESSION, {
    sessionId: SESSION,
    command: DebugCommand.STOP,
    threadId: null
  });
  await until(() => after.sent(DebugMessageType.DEBUG_ENDED)[0]);
  await after.stop();
  await rm(folder, { recursive: true });
});

test("a debugger that cannot be started fails the start with why", async () => {
  const ide = await createFakeIde({
    features: [
      runConfigurationsFeature({
        broken: defineRunConfiguration({
          run: () => ({ command: "node" }),
          debug: {
            filePatterns: ["*.steps"],
            start: () => ({
              adapter: {
                command: "no-such-debug-adapter"
              }
            })
          }
        })
      })
    ],
    answers: {
      [DebugMessageType.DEBUG_ENDED]() {}
    }
  });
  await assert.rejects(
    ide.host.sendMessage(DebugMessageType.START_DEBUG_SESSION, {
      sessionId: "2",
      type: "broken",
      options: {},
      projectPath: null,
      breakpoints: []
    }),
    /no-such-debug-adapter/u
  );
  await ide.stop();
});
