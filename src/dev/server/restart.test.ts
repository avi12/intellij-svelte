import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import * as engine from "#src/dev/native/engine/engine.js";
import { SKIP_UNDER_FUNCTION_FORMAT } from "#src/dev/native/function-format-skip.js";
import { createModuleGraph } from "#src/dev/native/loading/module-graph.js";
import { openDevelopmentSession, runPluginInDevelopment } from "#src/dev/server/session.js";
import type { Frame } from "#src/messaging/frame.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType, PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

test("a plugin whose stop throws, and whose background never ends, is still replaced", async context => {
  const reported = context.mock.method(console, "error", () => {});
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  let hellos = 0;
  host.onMessage(MessageType.HELLO, () => {
    hellos += 1;
    return { version: PROTOCOL_VERSION };
  });
  const session = openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });
  const definition = { background: () => new Promise<void>(() => {}) };
  await runPluginInDevelopment(definition);
  const { running } = session;
  assert.ok(running);
  // As after an edit of the framework: another `runPlugin` started the one that runs
  session.running = {
    ...running,
    run: async () => () => {},
    stop() {
      running.stop();
      throw new Error("the stop failed");
    }
  };

  await runPluginInDevelopment(definition);

  assert.equal(hellos, 2);
  assert.equal(reported.mock.callCount(), 1);
  session.running?.stop();
});

test(
  "a dispose that never finishes does not hold back the new code",
  { skip: SKIP_UNDER_FUNCTION_FORMAT },
  async context => {
    const reported = context.mock.method(console, "error", () => {});
    const id = "/project/hung.ts";
    const graph = await createModuleGraph({
      fetchCode: async () => "",
      send() {},
      engine: () => engine
    });
    graph.supply([
      {
        id,
        code: "import.meta.hot.dispose(() => new Promise(() => {}));"
      }
    ]);
    const hooks = registerHooks(graph.hooks);
    context.after(() => hooks.deregister());
    await graph.load(id);
    context.mock.timers.enable({ apis: ["setTimeout"] });
    let isApplied = false;
    const update = engine
      .applyUpdate({
        graph,
        boundaries: [
          {
            id,
            acceptedBy: id
          }
        ],
        invalidated: [id],
        modules: [
          {
            id,
            code: "export const a = 2;"
          }
        ]
      })
      .then(() => (isApplied = true));
    while (!isApplied) {
      await nextTick();
      context.mock.timers.runAll();
    }

    await update;
    assert.match(String(reported.mock.calls.map(call => call.arguments[0])), /did not finish/u);
  }
);
