import assert from "node:assert/strict";
import { test } from "node:test";

import { actionUpdatesFeature, setActionUpdater } from "#src/app/features/actions.js";
import { runPlugin } from "#src/app/run-plugin.js";
import type { Frame } from "#src/messaging/frame.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";
import type { ContextMenuItems } from "#src/protocol/areas/web/windows/commands.js";
import { CommandsMessageType } from "#src/protocol/areas/web/windows/commands.js";
import { createIdeLink } from "#src/protocol/link.js";
import { PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { contextMenus } from "./context-menus.ts";
import { ItemType } from "./enums.ts";

const PLACE = {
  path: "/app/a.ts",
  selectedPaths: ["/app/a.ts"],
  selectionStart: null,
  selectionEnd: null,
  selectionText: null,
  place: "EditorPopup"
};
function settle() {
  return new Promise(resolve => setImmediate(resolve));
}

const HIDE_ID = "plugin.hide";
const PLAIN_ID = "plugin.plain";

async function startFakeHost() {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const host = createIdeLink({ transport: hostEnd });
  const menus: ContextMenuItems[] = [];
  const updaters: string[][] = [];
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(CommandsMessageType.SET_CONTEXT_MENUS, ({ data }) => {
    menus.push(data);
  });
  host.onMessage(ActionsMessageType.SET_ACTION_UPDATERS, ({ data }) => {
    updaters.push(data.actionIds);
  });
  const stop = await runPlugin({
    actions: {},
    features: [
      actionUpdatesFeature({
        [HIDE_ID]: () => ({ isVisible: false }),
        [PLAIN_ID]: undefined
      })
    ],
    transport: pluginEnd,
    onClosed() {}
  });
  await settle();
  return {
    host,
    menus,
    updaters,
    stop
  };
}

function checkedOf(menu: ContextMenuItems | undefined) {
  return menu?.items.filter(item => item.isSelected).map(item => item.id);
}

test("radio items next to each other are one choice, and a separator starts another", async () => {
  const { host, menus, stop } = await startFakeHost();
  for (const id of ["a", "b", "line", "c"]) {
    await contextMenus.create({
      id,
      title: id,
      type: id === "line" ? ItemType.SEPARATOR : ItemType.RADIO,
      checked: id === "a" || id === "c"
    });
  }

  await host.sendMessage(CommandsMessageType.CONTEXT_MENU_CLICKED, {
    ...PLACE,
    id: "b"
  });
  assert.deepEqual(checkedOf(menus.at(-1)), ["b", "c"]);
  await contextMenus.removeAll();
  stop();
});

test("a menu about to open gets the items its onShown listeners leave", async () => {
  const { host, menus, stop } = await startFakeHost();
  await contextMenus.create({
    id: "lookup",
    title: "Look up",
    groups: ["ToolsMenu"]
  });
  await contextMenus.create({
    id: "inside",
    title: "Inside",
    parentId: "lookup"
  });
  assert.equal(menus.at(-1)?.isComputedOnShow, false);
  async function listener({ path }: { path: string | null }) {
    await contextMenus.update("lookup", { title: `Look up ${path}` });
  }

  contextMenus.onShown.addListener(listener);
  await settle();
  assert.equal(menus.at(-1)?.isComputedOnShow, true);
  const shown = await host.sendMessage(CommandsMessageType.CONTEXT_MENU_SHOWN, PLACE);
  assert.equal(shown.items[0]?.title, "Look up /app/a.ts");
  assert.deepEqual(
    shown.items.map(item => [item.groups, item.contexts]),
    [
      [["ToolsMenu"], []],
      [["ToolsMenu"], []]
    ]
  );
  contextMenus.onShown.removeListener(listener);
  await contextMenus.removeAll();
  stop();
});

test("an action's update answers the host, and replacing it in place changes which actions are asked", async () => {
  const { host, updaters, stop } = await startFakeHost();
  assert.deepEqual(updaters.at(-1), [HIDE_ID]);
  const context = {
    path: null,
    selectedPaths: [],
    selectionStart: null,
    selectionEnd: null,
    place: null,
    isSelected: null
  };
  function ask(actionId: string) {
    return host.sendMessage(ActionsMessageType.UPDATE_ACTION, {
      actionId,
      context
    });
  }

  assert.deepEqual(await ask(HIDE_ID), { isVisible: false });
  setActionUpdater({
    id: PLAIN_ID,
    update: () => ({ text: "New" })
  });
  await settle();
  assert.deepEqual(updaters.at(-1), [HIDE_ID, PLAIN_ID]);
  assert.deepEqual(await ask(PLAIN_ID), { text: "New" });
  stop();
});
