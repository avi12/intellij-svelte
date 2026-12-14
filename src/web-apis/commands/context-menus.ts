// chrome.contextMenus: the app keeps the items and their rules, and the host draws the list it was last sent.

import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { MenuClick, MenuItem, MenuShownPlace } from "#src/protocol/areas/web/windows/commands.js";
import { CommandsMessageType } from "#src/protocol/areas/web/windows/commands.js";
import { createChromeEvent } from "#src/web-apis/events.js";

import { ContextType, ItemType } from "./enums.ts";

/** The id of a context menu item. */
export type MenuItemId = string | number;

/** What changes an item, as `chrome.contextMenus.update` takes it; a part left out keeps what it had. */
export interface UpdateProperties {
  /** What the menu shows; a separator has none. */
  title?: string;
  type?: ItemType;

  /** Whether a checkbox or a radio item is checked. */
  checked?: boolean;

  /** Where the item shows; when it and `groups` are left out, where its parent does, else the editor. */
  contexts?: readonly ContextType[];

  /**
   * Action groups of the IDE the item shows in besides `contexts`: an `ActionGroup` (`"ToolsMenu"`) or any other
   * group's id. With `onShown` this is a computed action group.
   */
  groups?: readonly string[];

  /** An `AllIcons` name or the path of an image file. */
  icon?: string;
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

  /** For a checkbox or a radio item, what it is now. */
  checked?: boolean;

  /** For a checkbox or a radio item, what it was before the click. */
  wasChecked?: boolean;
  selectionText?: string;
}

/** What `onShown` is given: where the menu opened. */
export type OnShownData = Omit<MenuShownPlace, "selectionText"> & { selectionText?: string };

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
const shown = createChromeEvent<[info: OnShownData]>({
  start() {
    queueMicrotask(republish);
    return () => queueMicrotask(republish);
  }
});
let nextId = 1;

/** Where an item shows: what it says, else what the item it is inside says, else the editor. */
function shownIn({ contexts, groups, parentId }: UpdateProperties) {
  const isSaid = contexts !== undefined || groups !== undefined;
  let above = parentId;
  let said: UpdateProperties = {
    contexts: contexts ?? [],
    groups: groups ?? []
  };
  while (!isSaid && above !== undefined) {
    const { properties } = entryOf(above);
    const isSaidAbove = properties.contexts !== undefined || properties.groups !== undefined;
    if (isSaidAbove) {
      said = properties;
      break;
    }

    above = properties.parentId;
  }

  const isDefault = !isSaid && above === undefined;
  return {
    contexts: isDefault ? [ContextType.EDITOR] : (said.contexts ?? []),
    groups: said.groups ?? []
  };
}

function wireItem({ id, properties }: Entry) {
  const { type = ItemType.NORMAL, title = "", icon, parentId } = properties;
  const { contexts, groups } = shownIn(properties);
  return {
    id: String(id),
    parentId: parentId === undefined ? null : String(parentId),
    type,
    title,
    contexts: [...contexts],
    groups: [...groups],
    ...(icon === undefined ? {} : { icon }),
    isSelected: properties.checked ?? false,
    isEnabled: properties.enabled ?? true,
    isVisible: properties.visible ?? true
  } satisfies MenuItem;
}

function wireItems() {
  return {
    items: [...entries.values()].map(wireItem),
    isComputedOnShow: shown.event.hasListeners()
  };
}

function publish() {
  return ideLink().sendMessage(CommandsMessageType.SET_CONTEXT_MENUS, wireItems());
}

// A listener may be added before the plugin has an item, and removed as it stops: neither has anyone to fail to
function republish() {
  publish().catch(() => {});
}

/** Whether two items are choices of one group: radio items with the same parent and nothing else between them. */
function radioRunOf(clickedEntry: Entry) {
  const siblings = [...entries.values()].filter(
    ({ properties }) => String(properties.parentId) === String(clickedEntry.properties.parentId)
  );
  const runs: Entry[][] = [[]];
  for (const sibling of siblings) {
    if (sibling.properties.type === ItemType.RADIO) {
      runs.at(-1)?.push(sibling);
    } else {
      runs.push([]);
    }
  }

  return runs.find(run => run.includes(clickedEntry)) ?? [];
}

/**
 * Lets the `onShown` listeners change the items for the place a menu opened at.
 *
 * @param place - Where it opened.
 * @returns The items to draw.
 */
export async function computeMenuItems({ selectionText, ...place }: MenuShownPlace) {
  await shown.dispatchAndWait({
    ...place,
    ...(selectionText === null ? {} : { selectionText })
  });
  return wireItems();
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
  const isRadio = type === ItemType.RADIO;
  const isCheckable = isCheckbox || isRadio;
  const isChecked = isRadio || !checked;
  if (isCheckable) {
    for (const other of isRadio ? radioRunOf(entry) : []) {
      other.properties.checked = false;
    }

    entry.properties.checked = isChecked;
    await publish();
  }

  clicked.dispatch({
    ...place,
    menuItemId: entry.id,
    ...(parentId === undefined ? {} : { parentMenuItemId: parentId }),
    ...(isCheckable
      ? {
          checked: isChecked,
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
   * A menu is about to open: change the items for it, as `browser.menus.onShown` does. The menu waits for a
   * promise the listener returns, for a moment.
   *
   * @example
   * contextMenus.onShown.addListener(({ path }) => contextMenus.update("lookup", { visible: !!path?.endsWith(".ts") }));
   */
  onShown: shown.event,
  /**
   * The user clicked one of the items.
   *
   * @example
   * contextMenus.onClicked.addListener(({ menuItemId, selectionText }) => console.error(menuItemId, selectionText));
   */
  onClicked: clicked.event
};
