import assert from "node:assert/strict";
import { test } from "node:test";

import { runPlugin } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import type { ActionContext, ActionState } from "#src/protocol/areas/ui/actions.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";
import type { MenuItem } from "#src/protocol/areas/web/windows/commands.js";
import { CommandsMessageType } from "#src/protocol/areas/web/windows/commands.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";
import { addEventListener } from "#src/web-apis/runtime/environment/page-hide.js";

import { action } from "./action.ts";
import { commands } from "./commands.ts";
import { ContextMenuError, contextMenus } from "./context-menus.ts";
import type { OnClickData } from "./context-menus.ts";
import { ContextType, ItemType } from "./enums.ts";
import { actionIdsFeature, actionNamesFeature } from "./own-commands.ts";

const PLUGIN_ID = "com.example.todo";
const WALK_ID = "Walk.Next";
const CONTEXT: ActionContext = {
  path: "/app/src/main.ts",
  selectedPaths: ["/app/src/main.ts"],
  selectionStart: 4,
  selectionEnd: 9,
  place: "EditorPopup",
  isSelected: null
};

async function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const states: ActionState[] = [];
  const ran: string[] = [];
  const menus: MenuItem[][] = [];
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(ActionsMessageType.SET_ACTION_STATE, ({ data }) => {
    states.push(data);
  });
  host.onMessage(ActionsMessageType.RUN_ACTION, ({ data }) => {
    if (data.actionId === "Missing") {
      throw new Error("No such action: Missing");
    }

    ran.push(data.actionId);
  });
  host.onMessage(CommandsMessageType.GET_COMMANDS, ({ data: { ids } }) =>
    ids.map(id => ({
      id,
      description: "Greet",
      shortcut: "Ctrl+G"
    }))
  );
  host.onMessage(CommandsMessageType.SET_CONTEXT_MENUS, ({ data }) => {
    menus.push(data.items);
  });
  const stop = await runPlugin({
    actions: {
      [`${PLUGIN_ID}.greet`]() {},
      [WALK_ID]() {}
    },
    features: [actionNamesFeature(PLUGIN_ID), actionIdsFeature({ next: WALK_ID })],
    transport: pluginEnd,
    onClosed() {}
  });
  return {
    host,
    states,
    ran,
    menus,
    stop
  };
}

test("commands name the plugin's actions by entrypoint, run any action and report what ran", async () => {
  const { host, ran, stop } = await startFakeHost();
  const names: string[] = [];
  commands.onCommand.addListener(name => names.push(name));
  assert.deepEqual(
    (await commands.getAll()).map(({ name }) => name),
    ["greet", "next"]
  );
  await commands.execute("next");
  await commands.execute("EditorCopy");
  assert.deepEqual(ran, [WALK_ID, "EditorCopy"]);
  await assert.rejects(commands.execute("Missing"), /No such action: Missing/u);
  await host.sendMessage(ActionsMessageType.ACTION_PERFORMED, {
    actionId: `${PLUGIN_ID}.greet`,
    context: CONTEXT
  });
  assert.deepEqual(names, ["greet"]);
  stop();
});

test("what the plugin does as it stops still names its actions, and a failure there does not stop the stop", async context => {
  const reported = context.mock.method(console, "error", () => {});
  const { states, stop } = await startFakeHost();
  const sent: Promise<unknown>[] = [];
  addEventListener("pagehide", () => {
    throw new Error("a listener that fails");
  });
  addEventListener("pagehide", () => sent.push(action.disable("next")));
  stop();
  await Promise.allSettled(sent);
  assert.equal(sent.length, 1);
  assert.equal(reported.mock.callCount(), 1);
  assert.equal(states.length, 1);
});

test("an action that does not exist rejects rather than throws", async () => {
  await assert.rejects(action.enable("next"));
});

test("action sends only the part it changes", async () => {
  const { states, stop } = await startFakeHost();
  await action.disable("greet");
  await action.setTitle({
    name: "next",
    title: "Onwards"
  });
  assert.deepEqual(states, [
    {
      actionId: `${PLUGIN_ID}.greet`,
      isEnabled: false
    },
    {
      actionId: WALK_ID,
      text: "Onwards"
    }
  ]);
  stop();
});

test("contextMenus keeps the tree, flips a checkbox and removes children with their parent", async () => {
  const { host, menus, stop } = await startFakeHost();
  const clicks: OnClickData[] = [];
  contextMenus.onClicked.addListener(info => clicks.push(info));
  await contextMenus.create({
    id: "tools",
    title: "Tools",
    contexts: [ContextType.FILE]
  });
  await contextMenus.create({
    id: "wrap",
    title: "Wrap",
    type: ItemType.CHECKBOX,
    parentId: "tools"
  });
  await assert.rejects(
    contextMenus.create({
      id: "wrap",
      title: "Again"
    }),
    ContextMenuError
  );
  await assert.rejects(contextMenus.update("tools", { parentId: "wrap" }), ContextMenuError);
  await assert.rejects(contextMenus.create({}), ContextMenuError);
  await host.sendMessage(CommandsMessageType.CONTEXT_MENU_CLICKED, {
    id: "wrap",
    path: null,
    selectedPaths: [],
    selectionStart: null,
    selectionEnd: null,
    selectionText: "word",
    place: "ProjectViewPopup"
  });
  assert.equal(clicks[0]?.checked, true);
  assert.equal(clicks[0]?.wasChecked, false);
  assert.equal(clicks[0]?.parentMenuItemId, "tools");
  assert.equal(menus.at(-1)?.[1]?.isSelected, true);
  await contextMenus.remove("tools");
  assert.deepEqual(menus.at(-1), []);
  stop();
});
