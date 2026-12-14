import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

import type { Json } from "#src/messaging/json.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import { ExtensionsMessageType } from "#src/protocol/areas/platform/extensions.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { extensionsFeature } from "./runtime.ts";
import type { ExtensionBinding } from "./runtime.ts";
import type { Handle } from "./types.ts";

const INVOCATION_ID = 7;
const UNKEPT_ID = 99;
const TEXT = {
  kind: "string",
  isNullable: true
} as const;
const ELEMENT_ARGUMENT = {
  $handle: 41,
  class: "com.intellij.psi.impl.source.tree.LeafPsiElement"
} as const;
const PROJECT_ARGUMENT = {
  $handle: 42,
  class: "com.intellij.openapi.project.impl.ProjectImpl",
  name: "demo",
  basePath: "/demo"
} as const;

function binding(implementation: Record<string, unknown>) {
  const extension: ExtensionBinding = {
    id: "live",
    shapes: {
      describe: TEXT
    },
    definition: {
      implementation
    }
  };
  return extension;
}

async function start(implementation: Record<string, unknown>) {
  const calls: object[] = [];
  const released: number[] = [];
  const ide = await createFakeIde({
    features: [extensionsFeature([binding(implementation)])],
    answers: {
      [BridgeMessageType.BRIDGE_CALL]({ data }) {
        calls.push(data);
        return { value: "leaf" };
      },
      [BridgeMessageType.BRIDGE_RELEASE]({ data }) {
        released.push(...data.handles);
      }
    }
  });
  function ask(args: Json[]) {
    return ide.host.sendMessage(ExtensionsMessageType.EXTENSION_CALL, {
      extensionId: "live",
      method: "describe",
      args,
      invocationId: INVOCATION_ID
    });
  }

  return {
    ...ide,
    ask,
    calls,
    released
  };
}

test("an IDE object an extension receives answers its methods, in the invocation that passed it", async () => {
  const { ask, calls, stop } = await start({
    describe: async (element: Handle<"com.intellij.psi.PsiElement">) => element.getText()
  });
  assert.equal(await ask([ELEMENT_ARGUMENT]), "leaf");
  assert.deepEqual(calls, [
    {
      ...calls[0],
      invocationId: INVOCATION_ID,
      call: {
        kind: "method",
        target: {
          $handle: 41
        },
        member: "getText",
        args: []
      }
    }
  ]);
  stop();
});

test("the facts the host sends with a handle read without a call, and enums and maps arrive as values", async () => {
  const seen: unknown[] = [];
  const { ask, calls, stop } = await start({
    describe(project: Handle<"com.intellij.openapi.project.Project">, level: string, map: Map<string, number>) {
      seen.push(project.name, project.basePath, level, map.get("a"));
      return null;
    }
  });
  await ask([
    PROJECT_ARGUMENT,
    {
      $enum: "HIGH",
      class: "demo.Level"
    },
    { $map: [["a", 1]] }
  ]);
  assert.deepEqual(seen, ["demo", "/demo", "HIGH", 1]);
  assert.deepEqual(calls, []);
  stop();
});

test("an object returned by an extension crosses back as its handle", async () => {
  const { host, stop } = await createFakeIde({
    features: [
      extensionsFeature([
        {
          id: "live",
          shapes: {
            pick: {
              kind: "object",
              isNullable: true
            }
          },
          definition: {
            implementation: {
              pick: (element: unknown) => element
            }
          }
        }
      ])
    ]
  });
  const answer = await host.sendMessage(ExtensionsMessageType.EXTENSION_CALL, {
    extensionId: "live",
    method: "pick",
    args: [ELEMENT_ARGUMENT],
    invocationId: INVOCATION_ID
  });
  assert.deepEqual(answer, { $handle: 41 });
  stop();
});

test("a handle nothing keeps is released, also when no method took it", async () => {
  setFlagsFromString("--expose-gc");
  const collect: () => void = runInNewContext("gc");
  const { ask, released, stop } = await start({});
  await ask([
    {
      ...ELEMENT_ARGUMENT,
      $handle: UNKEPT_ID
    }
  ]);
  for (let attempt = 0; attempt < 50 && !released.includes(UNKEPT_ID); attempt++) {
    collect();
    await delay(20);
  }

  assert.ok(released.includes(UNKEPT_ID));
  stop();
});

test("a development run that loads the extensions again hands live objects to the new code", async () => {
  const first = await start({ describe: () => "old" });
  assert.equal(await first.ask([ELEMENT_ARGUMENT]), "old");
  first.stop();
  const second = await start({
    describe: async (element: Handle<"com.intellij.psi.PsiElement">) => element.getText()
  });
  assert.equal(await second.ask([ELEMENT_ARGUMENT]), "leaf");
  assert.equal(second.calls.length, 1);
  second.stop();
});
