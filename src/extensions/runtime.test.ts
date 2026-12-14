import assert from "node:assert/strict";
import { mock, test } from "node:test";

import type { Json } from "#src/messaging/json.js";
import { ExtensionsMessageType } from "#src/protocol/areas/platform/extensions.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { extensionsFeature } from "./runtime.ts";
import type { ExtensionBinding } from "./runtime.ts";
import { ShapeKind, shapeSchema } from "./shape.ts";

const BOOLEAN = {
  kind: "boolean",
  isNullable: false
} as const;
const TEXT = {
  kind: "string",
  isNullable: true
} as const;
const VOID = {
  kind: "void",
  isNullable: false
} as const;

function silenceReports() {
  return mock.method(console, "error", () => {});
}

function reportsOf(reports: ReturnType<typeof silenceReports>) {
  return reports.mock.calls
    .map(call => String(call.arguments[0]))
    .filter(message => message.startsWith("intellij-svelte: "));
}

async function start(bindings: readonly ExtensionBinding[]) {
  return createFakeIde({ features: [extensionsFeature(bindings)] });
}

function call({ extensionId, method, args = [] }: { extensionId: string; method: string; args?: Json[] }) {
  return {
    extensionId,
    method,
    args
  };
}

test("a call reaches the method of its extension with the arguments, and the answer comes back", async () => {
  const seen: unknown[] = [];
  const { host, stop } = await start([
    {
      id: "check",
      shapes: {
        isReady: BOOLEAN
      },
      definition: {
        implementation: {
          async isReady(project: unknown) {
            seen.push(project);
            return true;
          }
        }
      }
    }
  ]);
  const answer = await host.sendMessage(
    ExtensionsMessageType.EXTENSION_CALL,
    call({
      extensionId: "check",
      method: "isReady",
      args: [
        {
          $handle: 1,
          class: "P",
          name: "demo"
        }
      ]
    })
  );
  assert.equal(answer, true);
  assert.equal(seen.length, 1);
  assert.equal(Object(seen[0]).name, "demo");
  stop();
});

test("a notification runs the method and answers nothing", async () => {
  const seen: string[] = [];
  const { host, stop } = await start([
    {
      id: "listen",
      shapes: {
        changed: VOID
      },
      definition: {
        implementation: {
          changed: (name: string) => seen.push(name)
        }
      }
    }
  ]);
  await host.sendMessage(
    ExtensionsMessageType.EXTENSION_NOTIFY,
    call({
      extensionId: "listen",
      method: "changed",
      args: ["a"]
    })
  );
  assert.deepEqual(seen, ["a"]);
  stop();
});

test("a method the extension does not give, or an answer null, comes back as null so the default stands", async () => {
  const { host, stop } = await start([
    {
      id: "x",
      shapes: {
        title: TEXT,
        other: BOOLEAN
      },
      definition: {
        implementation: {
          title: () => undefined
        }
      }
    }
  ]);
  assert.equal(
    await host.sendMessage(
      ExtensionsMessageType.EXTENSION_CALL,
      call({
        extensionId: "x",
        method: "title"
      })
    ),
    null
  );
  assert.equal(
    await host.sendMessage(
      ExtensionsMessageType.EXTENSION_CALL,
      call({
        extensionId: "x",
        method: "other"
      })
    ),
    null
  );
  stop();
});

test("an extension that throws, answers the wrong thing or is not in the plugin is reported once and answered for", async () => {
  const reports = silenceReports();
  const { host, stop } = await start([
    {
      id: "bad",
      shapes: {
        isReady: BOOLEAN,
        title: TEXT
      },
      definition: {
        implementation: {
          isReady() {
            throw new Error("broken");
          },
          title: () => 3
        }
      }
    }
  ]);
  assert.equal(
    await host.sendMessage(
      ExtensionsMessageType.EXTENSION_CALL,
      call({
        extensionId: "bad",
        method: "isReady"
      })
    ),
    null
  );
  assert.equal(
    await host.sendMessage(
      ExtensionsMessageType.EXTENSION_CALL,
      call({
        extensionId: "bad",
        method: "isReady"
      })
    ),
    null
  );
  assert.equal(
    await host.sendMessage(
      ExtensionsMessageType.EXTENSION_CALL,
      call({
        extensionId: "bad",
        method: "title"
      })
    ),
    null
  );
  assert.equal(
    await host.sendMessage(
      ExtensionsMessageType.EXTENSION_CALL,
      call({
        extensionId: "gone",
        method: "isReady"
      })
    ),
    null
  );
  const messages = reportsOf(reports);
  assert.equal(messages.length, 2);
  assert.match(messages[0] ?? "", /extension "bad" threw in isReady: .*broken/u);
  assert.match(messages[1] ?? "", /extension "gone" is not part of the running plugin/u);
  reports.mock.restore();
  stop();
});

test("the schema of a shape accepts what it names and, for a nullable answer, nothing", () => {
  const text = shapeSchema({
    kind: ShapeKind.STRING,
    isNullable: true
  });
  assert.equal(text.safeParse("a").success, true);
  assert.equal(text.safeParse(undefined).success, true);
  assert.equal(text.safeParse(3).success, false);
  const whole = shapeSchema({
    kind: ShapeKind.INT,
    isNullable: false
  });
  assert.equal(whole.safeParse(3).success, true);
  assert.equal(whole.safeParse(3.5).success, false);
  const level = shapeSchema({
    kind: ShapeKind.ENUM,
    isNullable: false,
    enumType: "demo.Level"
  });
  assert.equal(level.safeParse({ $enum: "HIGH" }).success, true);
});
