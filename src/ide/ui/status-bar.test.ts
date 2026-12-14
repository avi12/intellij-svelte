import assert from "node:assert/strict";
import { test } from "node:test";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { connectIde } from "#src/ide/connection.js";
import type { Frame } from "#src/messaging/frame.js";
import { StatusBarMessageType } from "#src/protocol/areas/ui/status-bar.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { createStatusBarWidget, setStatusBarMessage, showHint, statusBarWidgetsFeature } from "./status-bar.ts";

function tick() {
  return new Promise(resolve => setTimeout(resolve, 10));
}

function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const updates: unknown[] = [];
  const texts: string[] = [];
  host.onMessage(StatusBarMessageType.UPDATE_STATUS_BAR_WIDGET, ({ data }) => {
    updates.push(data);
  });
  host.onMessage(StatusBarMessageType.SET_STATUS_BAR_MESSAGE, ({ data }) => {
    texts.push(`message:${data.text}`);
  });
  host.onMessage(StatusBarMessageType.SHOW_HINT, ({ data }) => {
    texts.push(`hint:${data.text}`);
  });
  const link = createIdeLink({
    transport: pluginEnd,
    onClosed() {}
  });
  connectIde(link);
  return {
    host,
    link,
    updates,
    texts,
    stop() {
      connectIde(null);
      host.close();
    }
  };
}

function attach({
  link,
  widgets
}: {
  link: PluginFeatureContext["link"];
  widgets: Parameters<typeof statusBarWidgetsFeature>[0];
}) {
  const connected = Promise.withResolvers<undefined>();
  // The feature uses only the link, the connected promise and the surfaces map.
  const context: Pick<PluginFeatureContext, "link" | "connected" | "surfaces"> = {
    link,
    connected: connected.promise,
    surfaces: new Map()
  };
  const stop = statusBarWidgetsFeature(widgets)(context);
  return {
    connected,
    stop
  };
}

test("a widget sends what it starts with, then every update at once", async () => {
  const fake = startFakeHost();
  const widget = createStatusBarWidget({
    text: "Todo: 0",
    tooltip: "none"
  });
  widget.update({ text: "early" });
  const { connected, stop } = attach({
    link: fake.link,
    widgets: [
      {
        id: "p.todo",
        widget
      }
    ]
  });
  connected.resolve(undefined);
  await tick();
  assert.deepEqual(fake.updates, [
    {
      widgetId: "p.todo",
      text: "early",
      tooltip: "none"
    }
  ]);
  widget.update({ text: "Todo: 3" });
  await tick();
  assert.deepEqual(fake.updates.at(-1), {
    widgetId: "p.todo",
    text: "Todo: 3"
  });

  if (typeof stop === "function") {
    stop();
  }

  fake.stop();
});

test("a click in the IDE runs the onClick of the widget", async () => {
  const fake = startFakeHost();
  let clicks = 0;
  const widget = createStatusBarWidget({
    onClick() {
      clicks++;
    }
  });
  const { connected, stop } = attach({
    link: fake.link,
    widgets: [
      {
        id: "p.todo",
        widget
      }
    ]
  });
  connected.resolve(undefined);
  await fake.host.sendMessage(StatusBarMessageType.STATUS_BAR_WIDGET_CLICKED, { widgetId: "p.todo" });
  assert.equal(clicks, 1);

  if (typeof stop === "function") {
    stop();
  }

  fake.stop();
});

test("the status message and the hint go to the host", async () => {
  const fake = startFakeHost();
  await setStatusBarMessage("Synced");
  await showHint("Nothing here");
  assert.deepEqual(fake.texts, ["message:Synced", "hint:Nothing here"]);
  fake.stop();
});
