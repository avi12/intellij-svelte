import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { liveFixture } from "#src/dev/server/live/live-fixture.js";
import { openDevelopmentSession, runPluginInDevelopment } from "#src/dev/server/session.js";
import type { Frame } from "#src/messaging/frame.js";
import type { BuildToolOptions } from "#src/pipeline/kinds/project/build-tool.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { BuildToolMessageType } from "#src/protocol/areas/project/build-tool.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { buildToolsFeature } from "./build-tools.ts";

test("build tools added, edited and removed apply to a development run", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const announced: string[][] = [];
  const reloaded: string[] = [];
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(BuildToolMessageType.SET_BUILD_TOOLS, ({ data }) => {
    announced.push(data.tools.map(({ name }) => name));
  });
  openDevelopmentSession({
    transport: pluginEnd,
    reload() {}
  });

  function tool(name: string) {
    const options: BuildToolOptions = {
      name,
      settingsFiles: ["Makefile"],
      reload() {
        reloaded.push(name);
      }
    };
    return options;
  }

  async function run(tools: Record<string, BuildToolOptions>) {
    await runPluginInDevelopment({ liveFeatures: [liveFixture(buildToolsFeature(tools))] });
    await delay(0);
  }

  await run({ make: tool("Make") });
  assert.deepEqual(announced.at(-1), ["Make"]);
  await run({
    make: tool("GNU Make"),
    just: tool("Just")
  });
  assert.deepEqual(announced.at(-1), ["GNU Make", "Just"]);
  await host.sendMessage(BuildToolMessageType.RELOAD_BUILD_TOOL, {
    provider: "make",
    projectPath: "/p",
    isExplicit: true
  });
  assert.deepEqual(reloaded, ["GNU Make"]);

  await runPluginInDevelopment({});
  await delay(0);
  assert.deepEqual(announced.at(-1), []);
  globalThis.intellijSvelteDevelopmentSession?.running?.stop();
});
