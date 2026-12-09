import type { MenuClick, MenuItem } from "#src/protocol/areas/web/windows/commands.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

const NO_PLACE: Omit<MenuClick, "id"> = {
  path: null,
  selectedPaths: [],
  selectionStart: null,
  selectionEnd: null,
  selectionText: null,
  place: null
};

/** The context menus the fake IDE holds, and the click a test can make on one; its commands have no shortcuts. */
export function commandsFake({ host, settle }: FakeAreaContext) {
  let contextMenuItems: MenuItem[] = [];
  host.onMessage(MessageType.SET_CONTEXT_MENUS, ({ data: { items } }) => {
    contextMenuItems = items;
  });
  host.onMessage(MessageType.GET_COMMANDS, ({ data: { ids } }) =>
    ids.map(id => ({
      id,
      description: id,
      shortcut: ""
    }))
  );
  host.onMessage(MessageType.OPEN_SHORTCUT_SETTINGS, () => {});
  return {
    /** The items of the plugin's context menus, as the IDE has them now. */
    contextMenuItems: () => contextMenuItems,
    async clickContextMenu(id: string, place: Partial<Omit<MenuClick, "id">> = {}) {
      await host.sendMessage(MessageType.CONTEXT_MENU_CLICKED, {
        ...NO_PLACE,
        ...place,
        id
      });
      await settle();
    }
  };
}
