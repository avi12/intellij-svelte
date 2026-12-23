import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { ProjectRootManager } from "#src/bridge/generated/com/intellij/openapi/roots/ProjectRootManager.js";
import { connectIde } from "#src/ide/connection.js";
import { startSession } from "#src/ide/session.js";
import type { Frame } from "#src/messaging/frame.js";
import type { BridgeCall } from "#src/protocol/areas/platform/bridge.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { batch } from "./calls/batch.ts";
import { call } from "./calls/call.ts";
import { releaseHandle } from "./calls/handles.ts";
import { isJavaObject, javaClassName } from "./index.ts";
import { currentProject } from "./roots.ts";
import { subscribe } from "./subscribe.ts";
import { javaClass } from "./typed/java-class.ts";
import type { JavaObject, Topic } from "./types.ts";

function handleOf({ id, className }: { id: number; className: string }) {
  return {
    $handle: id,
    class: className
  };
}

function startFixture(answer: (entry: BridgeCall, index: number) => unknown) {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const calls: BridgeCall[] = [];
  const cancelled: number[] = [];
  const released: number[] = [];
  connectIde(createIdeLink({ transport: pluginEnd }));
  const endSession = startSession({} as never);
  host.onMessage(BridgeMessageType.BRIDGE_CALL, async ({ data }) => {
    calls.push(data.call);
    return { value: (await answer(data.call, calls.length - 1)) as never };
  });
  host.onMessage(BridgeMessageType.BRIDGE_BATCH, ({ data }) => {
    calls.push(...data.calls);
    return { values: data.calls.map((entry, index) => answer(entry, index) as never) };
  });
  host.onMessage(SessionMessageType.CANCEL_REQUEST, ({ data }) => {
    cancelled.push(data.requestId);
  });
  host.onMessage(BridgeMessageType.BRIDGE_RELEASE, ({ data }) => {
    released.push(...data.handles);
  });
  return {
    host,
    calls,
    cancelled,
    released,
    stop() {
      endSession();
      connectIde(null);
    }
  };
}

test("a root call answers a handle whose methods are calls on it", async () => {
  const fixture = startFixture(entry =>
    entry.kind === "root"
      ? handleOf({
          id: 1,
          className: "x.ProjectImpl"
        })
      : "demo"
  );
  const project = await call<JavaObject & { getName(): Promise<string> }>({
    kind: "root",
    member: "project"
  });
  assert.equal(isJavaObject(project), true);
  assert.equal(javaClassName(project), "x.ProjectImpl");
  assert.equal(await project.getName(), "demo");
  assert.deepEqual(fixture.calls[1], {
    kind: "method",
    target: {
      $handle: 1
    },
    member: "getName",
    args: []
  });
  fixture.stop();
});

test("the generated ProjectRootManager types getInstance(project).getContentRoots() and sends exactly that", async () => {
  const fixture = startFixture(entry => {
    if (entry.kind === "root") {
      return handleOf({
        id: 1,
        className: "x.ProjectImpl"
      });
    }

    return entry.kind === "static"
      ? handleOf({
          id: 2,
          className: "x.ProjectRootManagerImpl"
        })
      : [];
  });
  const project = await currentProject();
  const manager = await ProjectRootManager.getInstance(project);
  const roots: readonly unknown[] = await manager.getContentRoots();
  assert.deepEqual(roots, []);
  assert.deepEqual(fixture.calls[1], {
    kind: "static",
    class: "com.intellij.openapi.roots.ProjectRootManager",
    member: "getInstance",
    descriptor: "(Lcom/intellij/openapi/project/Project;)Lcom/intellij/openapi/roots/ProjectRootManager;",
    args: [{ $handle: 1 }]
  });
  assert.deepEqual(fixture.calls[2]?.member, "getContentRoots");
  fixture.stop();
});

test("a handle is not thenable, so awaiting it gives the handle back", async () => {
  const fixture = startFixture(() =>
    handleOf({
      id: 2,
      className: "x.Y"
    })
  );
  const handle = await call({
    kind: "root",
    member: "application"
  });
  assert.equal(isJavaObject(handle), true);
  fixture.stop();
});

test("values cross as the host expects them: enums by name, maps by entries, plain data as it is", async () => {
  const fixture = startFixture(() => ({
    $map: [
      [
        "k",
        {
          $enum: "DAYS",
          class: "x.Unit"
        }
      ]
    ]
  }));
  const answer = await call({
    kind: "static",
    class: "x.Y",
    member: "m",
    args: [3, "s", null, [1, 2], new Map([["a", 1]]), { plain: true }]
  });
  assert.deepEqual(answer, new Map([["k", "DAYS"]]));
  assert.deepEqual(fixture.calls[0]?.args, [3, "s", null, [1, 2], { $map: [["a", 1]] }, { plain: true }]);
  fixture.stop();
});

test("a static of a generated class names its descriptor when arity decides, and the constructor is new", async () => {
  const fixture = startFixture(() => null);
  const textClass = javaClass<{
    valueOf: (...args: number[]) => Promise<unknown>;
    new: () => Promise<unknown>;
  }>({
    className: "x.Text",
    descriptors: {
      valueOf: ["(I)Lx/Text;", "(Ljava/lang/Object;)Lx/Text;", "(II)Lx/Text;"],
      new: ["()V"]
    }
  });
  await textClass.valueOf(1);
  await textClass.valueOf(1, 2);
  await textClass.new();
  assert.equal(fixture.calls[0]?.descriptor, undefined, "two one-argument overloads leave the choice to the host");
  assert.equal(fixture.calls[1]?.descriptor, "(II)Lx/Text;");
  assert.deepEqual(fixture.calls[2], {
    kind: "new",
    class: "x.Text",
    descriptor: "()V",
    args: []
  });
  fixture.stop();
});

test("a batch sends every call in one message, chained by reference, and answers only what it returns", async () => {
  const fixture = startFixture((entry, index) => (entry.isKept === false ? null : `result ${index}`));
  const managerClass = javaClass<{ getInstance(project: unknown): Promise<unknown> }>({
    className: "x.Manager",
    descriptors: {
      getInstance: ["(Lx/Project;)Lx/Manager;"]
    }
  });
  const [names, count] = await batch(builder => {
    const manager = builder(managerClass).getInstance(builder.project()) as unknown as {
      getSelectedFiles(): unknown;
      size(): unknown;
    };
    return [manager.getSelectedFiles(), manager.size()];
  });
  assert.deepEqual([names, count], ["result 2", "result 3"]);
  assert.deepEqual(
    fixture.calls.map(entry => entry.isKept),
    [false, false, undefined, undefined]
  );
  assert.deepEqual(fixture.calls[1]?.args, [{ $ref: 0 }]);
  assert.deepEqual(fixture.calls[2]?.target, { $ref: 1 });
  fixture.stop();
});

test("a call that is aborted tells the host and rejects with the reason", async () => {
  const fixture = startFixture(async () => {
    await delay(50);
    return null;
  });
  const controller = new AbortController();
  const pending = call({
    kind: "root",
    member: "project",
    signal: controller.signal
  });
  controller.abort(new Error("enough"));
  await assert.rejects(pending, /enough/u);
  await delay(10);
  assert.equal(fixture.cancelled.length, 1);
  fixture.stop();
});

test("a released handle is announced once", async () => {
  const fixture = startFixture(() =>
    handleOf({
      id: 9,
      className: "x.Y"
    })
  );
  const handle = await call({
    kind: "root",
    member: "project"
  });
  releaseHandle(handle);
  releaseHandle(handle);
  await delay(60);
  assert.equal(fixture.released.filter(id => id === 9).length, 1);
  fixture.stop();
});

test("a subscription hears the host's events with decoded arguments, and stops when told to", async () => {
  const fixture = startFixture(() => null);
  const subscriptions: unknown[] = [];
  fixture.host.onMessage(BridgeMessageType.BRIDGE_SUBSCRIBE, ({ data }) => {
    subscriptions.push(data);
  });
  const opened: unknown[][] = [];
  const topic: Topic<{ fileOpened(file: string, handle: JavaObject): void }> = {
    topicClass: "x.Listener",
    topicField: "TOPIC",
    listenerClass: "x.Listener",
    scope: "project"
  };
  const stop = await subscribe(topic, {
    fileOpened(file, handle) {
      opened.push([file, handle]);
    }
  });
  assert.deepEqual(subscriptions, [
    {
      subscriptionId: 0,
      topicClass: "x.Listener",
      topicField: "TOPIC",
      listenerClass: "x.Listener",
      scope: "project"
    }
  ]);
  await fixture.host.sendMessage(BridgeMessageType.BRIDGE_EVENT, {
    subscriptionId: 0,
    method: "fileOpened",
    args: [
      "a.txt",
      handleOf({
        id: 4,
        className: "x.File"
      })
    ]
  });
  assert.equal(opened.length, 1);
  assert.equal(opened[0]?.[0], "a.txt");
  assert.equal(javaClassName(opened[0]?.[1]), "x.File");
  stop();
  await fixture.host.sendMessage(BridgeMessageType.BRIDGE_EVENT, {
    subscriptionId: 0,
    method: "fileOpened",
    args: ["b", null]
  });
  assert.equal(opened.length, 1);
  fixture.stop();
});

test("a function cannot be sent, and the error says what to use", async () => {
  const fixture = startFixture(() => null);
  await assert.rejects(
    call({
      kind: "static",
      class: "x.Y",
      member: "m",
      args: [() => 1]
    }),
    /bridge\.subscribe/u
  );
  fixture.stop();
});
