// chrome.contextMenus: the app keeps the items and their rules, and the host draws the list it was last sent.

import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { MenuClick, MenuItem } from "#src/protocol/areas/web/commands.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { createChromeEvent } from "#src/web-apis/events.js";

import { ContextType, ItemType } from "./enums.ts";

/** The id of a context menu item. */
export type MenuItemId = string | number;

/** What changes an item, as `chrome.contextMenus.update` takes it; a part left out keeps what it had. */
export interface UpdateProperties {
  /** What the menu shows; a separator has none. */
  title?: string;
  type?: ItemType;

  /** Whether a checkbox is checked. */
  checked?: boolean;

  /** Where the item shows; the editor when left out. */
  contexts?: readonly ContextType[];
  enabled?: boolean;
  visible?: boolean;

  /** The item this one is in a submenu of. */
  parentId?: MenuItemId;
}

/** What `chrome.contextMenus.create` takes. */
export interface CreateProperties extends UpdateProperties {
  /** The item's id; one is made when left out. */
  id?: MenuItemId;
}

/** What `onClicked` is given, as `chrome.contextMenus.OnClickData`, with where the IDE says the user was. */
export interface OnClickData extends Omit<MenuClick, "id" | "selectionText"> {
  menuItemId: MenuItemId;
  parentMenuItemId?: MenuItemId;

  /** For a checkbox, what it is now. */
  checked?: boolean;

  /** For a checkbox, what it was before the click. */
  wasChecked?: boolean;
  selectionText?: string;
}

interface Entry {
  id: MenuItemId;
  properties: UpdateProperties;
  letGo: () => void;
}

/** What a call to `contextMenus` rejects with when the items would not make a menu. */
export class ContextMenuError extends Error {
  override readonly name: string = "ContextMenuError";
}

const entries = new Map<string, Entry>();
const clicked = createChromeEvent<[info: OnClickData]>();
let nextId = 1;

function wireItem({ id, properties }: Entry) {
  const { type = ItemType.NORMAL, title = "", contexts, parentId } = properties;
  return {
    id: String(id),
    parentId: parentId === undefined ? null : String(parentId),
    type,
    title,
    contexts: [...(contexts ?? [ContextType.EDITOR])],
    isSelected: properties.checked ?? false,
    isEnabled: properties.enabled ?? true,
    isVisible: properties.visible ?? true
  } satisfies MenuItem;
}

function publish() {
  return ideLink().sendMessage(MessageType.SET_CONTEXT_MENUS, { items: [...entries.values()].map(wireItem) });
}

function entryOf(id: MenuItemId) {
  const entry = entries.get(String(id));
  if (!entry) {
    throw new ContextMenuError(`there is no context menu item "${id}"`);
  }

  return entry;
}

function check({ id, properties }: { id: MenuItemId; properties: UpdateProperties }) {
  const { type = ItemType.NORMAL, title, parentId } = properties;
  const isUntitled = type !== ItemType.SEPARATOR && !title;
  if (isUntitled) {
    throw new ContextMenuError(`context menu item "${id}" needs a title: only a separator has none`);
  }

  let ancestor = parentId;
  while (ancestor !== undefined) {
    if (String(ancestor) === String(id)) {
      throw new ContextMenuError(`context menu item "${id}" cannot be inside itself`);
    }

    ancestor = entryOf(ancestor).properties.parentId;
  }
}

/** Forgets an item and the items inside it. */
function drop(key: string) {
  entries.get(key)?.letGo();
  entries.delete(key);
  for (const [childKey, { properties }] of entries) {
    if (String(properties.parentId) === key) {
      drop(childKey);
    }
  }
}

/** Removes an item and what is inside it, and tells the host. */
async function remove(menuItemId: MenuItemId) {
  entryOf(menuItemId);
  drop(String(menuItemId));
  await publish();
}

// At the stop nothing waits for the answer, and a link already closed has nothing left to update
function removeAtStop(id: MenuItemId) {
  remove(id).catch(() => {});
}

/**
 * Flips the checkbox that was clicked and tells the listeners.
 *
 * @param click - The click the host reports; one for an item since removed is dropped.
 */
export async function routeMenuClick({ id, selectionText, ...place }: MenuClick) {
  const entry = entries.get(id);
  if (!entry) {
    return;
  }

  const { type, checked = false, parentId } = entry.properties;
  const isCheckbox = type === ItemType.CHECKBOX;
  if (isCheckbox) {
    entry.properties.checked = !checked;
    await publish();
  }

  clicked.dispatch({
    ...place,
    menuItemId: entry.id,
    ...(parentId === undefined ? {} : { parentMenuItemId: parentId }),
    ...(isCheckbox
      ? {
          checked: !checked,
          wasChecked: checked
        }
      : {}),
    ...(selectionText === null ? {} : { selectionText })
  });
}

/**
 * `chrome.contextMenus`: items in the context menus of the editor, the Project view and editor tabs. They last until
 * removed or the plugin stops.
 */
export const contextMenus = {
  /**
   * Adds an item and resolves to its id.
   *
   * @example
   * await contextMenus.create({ id: "lookup", title: "Look up", contexts: [ContextType.SELECTION] });
   */
  async create({ id: given, ...properties }: CreateProperties) {
    const id = given ?? nextId++;
    const key = String(id);
    if (entries.has(key)) {
      throw new ContextMenuError(`a context menu item "${id}" already exists`);
    }

    check({
      id,
      properties
    });
    entries.set(key, {
      id,
      properties,
      letGo: holdUntilStop(() => removeAtStop(id))
    });
    await publish();
    return id;
  },
  /**
   * Changes an item.
   *
   * @example
   * await contextMenus.update("lookup", { enabled: false });
   */
  async update(id: MenuItemId, changes: UpdateProperties) {
    const entry = entryOf(id);
    const properties = {
      ...entry.properties,
      ...changes
    };
    check({
      id,
      properties
    });
    entry.properties = properties;
    await publish();
  },
  /**
   * Removes an item and the items inside it.
   *
   * @example
   * await contextMenus.remove("lookup");
   */
  remove,
  /**
   * Removes every item of the plugin.
   *
   * @example
   * await contextMenus.removeAll();
   */
  async removeAll() {
    for (const key of entries.keys()) {
      drop(key);
    }

    await publish();
  },
  /**
   * The user clicked one of the items.
   *
   * @example
   * contextMenus.onClicked.addListener(({ menuItemId, selectionText }) => console.error(menuItemId, selectionText));
   */
  onClicked: clicked.event
};
