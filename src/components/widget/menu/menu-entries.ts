// The items of a component's context menu and of a toolbar, and the flat list the host draws them from.

import type { DrawnMenuItem } from "#src/protocol/areas/web/windows/commands.js";
import { ItemType } from "#src/web-apis/commands/enums.js";

/** One item of a context menu or a toolbar, with the names `chrome.contextMenus` gives them. */
export interface MenuEntry {
  /** What it shows; a separator has none, and a toolbar button with an `icon` shows it as its tooltip. */
  title?: string;
  /** `normal` when left out. */
  type?: ItemType;
  /** Whether a checkbox or a radio item is checked; the app keeps it. */
  checked?: boolean;
  /** Whether the user can choose it. */
  enabled?: boolean;
  /** Whether it is shown at all. */
  visible?: boolean;
  /** An `AllIcons` name or the path of an image file. */
  icon?: string;
  /** An action of the IDE (`"$Copy"`), which brings its own text, icon and behaviour. */
  actionId?: string;
  /** The items of its submenu. */
  children?: readonly MenuEntry[];
  /** The user chose it; `checked` is what a checkbox or radio item is asked to become. */
  onclick?(info: { checked: boolean }): void;
}

const PATH_SEPARATOR = ".";

/**
 * Writes the entries as the flat list the host draws; an item's id is its place in the tree.
 *
 * @param entries - The entries, as the app wrote them.
 * @returns The items, parents before their children.
 */
export function drawnItemsOf(entries: readonly MenuEntry[]) {
  const items: DrawnMenuItem[] = [];

  function add({ list, parentId }: { list: readonly MenuEntry[]; parentId: string | null }) {
    for (const [index, entry] of list.entries()) {
      const id = parentId === null ? String(index) : `${parentId}${PATH_SEPARATOR}${index}`;
      const { title = "", type = ItemType.NORMAL, checked = false, enabled = true, visible = true } = entry;
      items.push({
        id,
        parentId,
        type,
        title,
        isSelected: checked,
        isEnabled: enabled,
        isVisible: visible,
        ...(entry.icon === undefined ? {} : { icon: entry.icon }),
        ...(entry.actionId === undefined ? {} : { actionId: entry.actionId })
      });
      add({
        list: entry.children ?? [],
        parentId: id
      });
    }
  }

  add({
    list: entries,
    parentId: null
  });
  return items;
}

/**
 * Calls the `onclick` of the entry the host says was chosen; one that is gone by now is ignored.
 *
 * @param options - The entries and the chosen item's id.
 */
export function chooseEntry({ entries, id }: { entries: readonly MenuEntry[]; id: string }) {
  let list = entries;
  let entry: MenuEntry | undefined;
  for (const index of id.split(PATH_SEPARATOR)) {
    entry = list[Number(index)];
    list = entry?.children ?? [];
  }

  entry?.onclick?.({ checked: entry.type === ItemType.RADIO || !entry.checked });
}
