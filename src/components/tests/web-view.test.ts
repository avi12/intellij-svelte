import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import Echo from "#src/components/fixtures/Echo.svelte";
import { postToWebView } from "#src/components/widget/web-view-link.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { WebViewMessageType } from "#src/protocol/areas/ui/web-view.js";
import { OpKind } from "#src/protocol/names/ops.js";
import { Tag } from "#src/protocol/names/tag.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

const SURFACE = "Echo";

async function startEchoHost() {
  const { host, commits, stop } = await createFakeIde({
    toolWindows: {
      [SURFACE]: Echo
    },
    onError() {}
  });
  const posted: unknown[] = [];
  host.onMessage(WebViewMessageType.POST_WEB_VIEW_MESSAGE, ({ data }) => {
    posted.push(data);
  });
  await host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface: SURFACE });
  await delay(0);
  const ops = commits.flatMap(commit => commit.ops);
  const created = ops.find(operation => operation.op === OpKind.CREATE && operation.tag === Tag.WEB_VIEW);
  assert.ok(created, "no web view was created");
  return {
    host,
    ops,
    posted,
    stop,
    id: created.id
  };
}

test("a web view is one element carrying its source, and listening for the page's messages", async () => {
  const { ops, id, stop } = await startEchoHost();
  const attributes = Object.fromEntries(
    ops.flatMap(operation => {
      const isSetOnView = operation.op === OpKind.SET && operation.id === id;
      return isSetOnView ? [[operation.name, operation.value]] : [];
    })
  );
  assert.deepEqual(attributes, {
    src: "C:/pages/index.html",
    assetsRoot: "C:/pages",
    isAutoHeight: true
  });
  assert.ok(
    ops.some(operation => operation.op === OpKind.LISTEN && operation.id === id && operation.event === "message")
  );
  stop();
});

test("what the page posts reaches onmessage, and postMessage answers the page by the element's id", async () => {
  const { host, posted, id, stop } = await startEchoHost();
  await host.sendMessage(RenderingMessageType.EVENT, {
    id,
    name: "message",
    payload: {
      data: {
        type: "ready"
      }
    }
  });
  await delay(0);
  assert.deepEqual(posted, [
    {
      id,
      message: {
        echo: {
          type: "ready"
        }
      }
    }
  ]);
  stop();
});

test("a message event of another shape is refused before the plugin sees it", async () => {
  const { host, posted, id, stop } = await startEchoHost();
  await assert.rejects(
    host.sendMessage(RenderingMessageType.EVENT, {
      id,
      name: "message",
      payload: null
    })
  );
  assert.deepEqual(posted, []);
  stop();
});

test("posting to a web view that is not mounted throws", () => {
  assert.throws(() => {
    postToWebView({
      element: undefined,
      message: null
    });
  }, /not mounted/u);
});
