import assert from "node:assert/strict";
import { test } from "node:test";

import { connectIde } from "#src/ide/connection.js";
import { ExtensionPointArea } from "#src/manifest/declarative.js";
import type { Frame } from "#src/messaging/frame.js";
import type { BridgeCall, BridgeValue } from "#src/protocol/areas/platform/bridge.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";
import { PLUGIN_ENV } from "#src/web-apis/runtime/environment/plugin-info.js";

import { defineExtensionPoint } from "./define-point.ts";
import { PointType } from "./point-type.ts";

process.env[PLUGIN_ENV] = JSON.stringify({
  id: "com.example.greetings",
  name: "Greetings",
  version: "1.0.0",
  description: "Greets.",
  vendor: "Example",
  dataPath: "data",
  isDevelopment: false,
  ideSession: "one"
});

function startFixture() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const calls: BridgeCall[] = [];
  connectIde(createIdeLink({ transport: pluginEnd }));
  const answers: Readonly<Record<string, BridgeValue>> = {
    create: {
      $handle: 1,
      class: "com.intellij.openapi.extensions.ExtensionPointName"
    },
    project: {
      $handle: 2,
      class: "Project"
    },
    getExtensionList: [
      {
        $handle: 3,
        class: "com.other.Hello"
      }
    ],
    greet: "Hello, Ada"
  };
  host.onMessage(BridgeMessageType.BRIDGE_CALL, ({ data }) => {
    calls.push(data.call);
    return { value: answers[data.call.member ?? ""] ?? null };
  });
  host.onMessage(BridgeMessageType.BRIDGE_RELEASE, () => {});
  return {
    calls,
    stop() {
      connectIde(null);
    }
  };
}

test("the implementations are those of the point under the plugin's id, and their methods are bridge calls", async () => {
  const fixture = startFixture();
  const point = defineExtensionPoint({
    name: "greeter",
    methods: {
      greet: {
        parameters: [
          {
            name: "name",
            type: PointType.STRING
          }
        ],
        returns: PointType.STRING
      }
    }
  });
  const [greeter] = await point.extensions();
  assert.equal(await greeter?.greet("Ada"), "Hello, Ada");
  assert.deepEqual(
    fixture.calls.map(({ member }) => member),
    ["create", "getExtensionList", "greet"]
  );
  assert.deepEqual(fixture.calls[0]?.args, ["com.example.greetings.greeter"]);
  assert.deepEqual(fixture.calls[1]?.args, []);
  fixture.stop();
});

test("a point of the project area is asked for the project's implementations", async () => {
  const fixture = startFixture();
  const point = defineExtensionPoint({
    name: "greeter",
    area: ExtensionPointArea.PROJECT,
    methods: {
      greet: {}
    }
  });
  await point.extensions();
  assert.deepEqual(
    fixture.calls.map(({ member }) => member),
    ["create", "project", "getExtensionList"]
  );
  fixture.stop();
});
