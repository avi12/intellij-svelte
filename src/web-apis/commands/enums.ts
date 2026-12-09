// The closed sets of chrome.contextMenus, which `intellij-svelte/enums` hands plugins.

/**
 * Where a context menu item shows, as `chrome.contextMenus.ContextType` names it, with the IDE's own places.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/action-system.html
 */
export const ContextType = {
  /** Every place below. */
  ALL: "all",
  /** The editor's context menu. */
  EDITOR: "editor",
  /** The editor's context menu, while text is selected. */
  SELECTION: "selection",
  /** The context menu of the Project view. */
  FILE: "file",
  /** The context menu of an editor tab. */
  TAB: "tab"
} as const;

/** One of `ContextType`'s values. */
export type ContextType = (typeof ContextType)[keyof typeof ContextType];

/** What a menu or toolbar item is, as `chrome.contextMenus.ItemType` names it. */
export const ItemType = {
  /** An item that runs. */
  NORMAL: "normal",
  /** An item with a check mark, flipped by each click. */
  CHECKBOX: "checkbox",
  /** One choice of a run of radio items: choosing it unchecks the others next to it. */
  RADIO: "radio",
  /** A line between items. */
  SEPARATOR: "separator"
} as const;

/** One of `ItemType`'s values. */
export type ItemType = (typeof ItemType)[keyof typeof ItemType];
