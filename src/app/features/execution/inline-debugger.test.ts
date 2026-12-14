// A debugger written with `defineDebugger`, driven as the IDE's debugger drives it.

import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { defineRunConfiguration } from "#src/entrypoints/run.js";
import { defineDebugger } from "#src/pipeline/kinds/execution/debugger-definition.js";
import { DebugCommand } from "#src/protocol/areas/execution/debug.js";
import { DebugMessageType } from "#src/protocol/areas/execution/debug.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { runConfigurationsFeature } from "./run-configurations.ts";

const WAIT_MS = 10;
const SESSION = "1";
const PROGRAM = "/project/a.my";
const calls: string[] = [];

const myDebugger = defineDebugger(ide => ({
  start() {
    calls.push("start");
    ide.stopped();
  },
  setBreakpoints({ breakpoints }) {
    calls.push(`breakpoints ${breakpoints.map(({ line }) => line).join()}`);
  },
  stack: () => [
    {
      name: "main",
      path: PROGRAM,
      line: 2,
      variables: () => [
        {
          name: "list",
          value: "[1]",
          children: () => [
            {
              name: "0",
              value: "1"
            }
          ]
        }
      ],
      evaluate: expression => `${expression}!`
    }
  ],
  resume() {
    ide.output("done\n");
    ide.terminated(3);
  },
  stop() {
    calls.push("stop");
  }
}));

async function until(isDone: () => boolean) {
  while (!isDone()) {
    await delay(WAIT_MS);
  }
}

test("a TypeScript debugger sets breakpoints, stops, shows nested values, evaluates and ends", async () => {
  const configuration = defineRunConfiguration({
    run: () => ({ command: "node" }),
    debug: {
      filePatterns: ["*.my"],
      start: () => ({ adapter: myDebugger })
    }
  });
  const ide = await createFakeIde({
    features: [runConfigurationsFeature({ my: configuration })],
    answers: {
      [DebugMessageType.DEBUG_OUTPUT]() {},
      [DebugMessageType.DEBUG_STOPPED]() {},
      [DebugMessageType.DEBUG_CONTINUED]() {},
      [DebugMessageType.DEBUG_ENDED]() {}
    }
  });
  const sessionId = SESSION;
  const started = await ide.host.sendMessage(DebugMessageType.START_DEBUG_SESSION, {
    sessionId,
    type: "my",
    options: {},
    projectPath: null,
    breakpoints: [
      {
        path: PROGRAM,
        breakpoints: [{ line: 2 }]
      }
    ]
  });
  assert.equal(started.files[0]?.breakpoints[0]?.isVerified, true);
  await until(() => ide.sent(DebugMessageType.DEBUG_STOPPED).length > 0);
  assert.deepEqual(calls, ["breakpoints 2", "start"]);

  const { frames } = await ide.host.sendMessage(DebugMessageType.READ_DEBUG_FRAMES, {
    sessionId,
    threadId: 1
  });
  assert.equal(frames[0]?.line, 2);
  const frameId = frames[0]?.id ?? 0;
  const { scopes } = await ide.host.sendMessage(DebugMessageType.READ_DEBUG_SCOPES, {
    sessionId,
    frameId
  });
  const locals = await ide.host.sendMessage(DebugMessageType.READ_DEBUG_VARIABLES, {
    sessionId,
    reference: scopes[0]?.reference ?? 0
  });
  const nested = await ide.host.sendMessage(DebugMessageType.READ_DEBUG_VARIABLES, {
    sessionId,
    reference: locals.variables[0]?.reference ?? 0
  });
  assert.equal(nested.variables[0]?.value, "1");
  const evaluated = await ide.host.sendMessage(DebugMessageType.EVALUATE_IN_DEBUG_SESSION, {
    sessionId,
    frameId,
    expression: "x"
  });
  assert.equal(evaluated.value, "x!");

  const control = {
    sessionId,
    threadId: 1
  };
  await assert.rejects(
    ide.host.sendMessage(DebugMessageType.CONTROL_DEBUG_SESSION, {
      ...control,
      command: DebugCommand.STEP_OVER
    }),
    /has no stepOver/u
  );
  await ide.host.sendMessage(DebugMessageType.CONTROL_DEBUG_SESSION, {
    ...control,
    command: DebugCommand.RESUME
  });
  await until(() => ide.sent(DebugMessageType.DEBUG_ENDED).length > 0);
  assert.match(JSON.stringify(ide.sent(DebugMessageType.DEBUG_ENDED)), /"exitCode":3/u);
  assert.equal(calls.at(-1), "stop");
  await ide.stop();
});
