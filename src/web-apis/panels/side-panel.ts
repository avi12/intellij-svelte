import { ideLink } from "#src/ide/connection.js";
import { PanelsMessageType } from "#src/protocol/areas/web/windows/panels.js";

/** Which side panel: a tool window of the plugin (or of the IDE), in one project window. */
export interface SidePanelTarget {
  /** The tool window's id: its `title`, or the name of its file when it has none. */
  readonly id: string;
  /** The project window, as `windows` numbers it; the plugin's own when left out. */
  readonly windowId?: number;
}

/**
 * Shows a tool window and gives it the focus, opening it when it is closed.
 *
 * @example
 *   await sidePanel.open({ id: "Chat" });
 */
async function open({ id, windowId }: SidePanelTarget) {
  await ideLink().sendMessage(PanelsMessageType.OPEN_SIDE_PANEL, {
    id,
    windowId
  });
}

/**
 * Hides a tool window; its button stays.
 *
 * @example
 *   await sidePanel.close({ id: "Chat" });
 */
async function close({ id, windowId }: SidePanelTarget) {
  await ideLink().sendMessage(PanelsMessageType.CLOSE_SIDE_PANEL, {
    id,
    windowId
  });
}

/**
 * Enables or disables a tool window: a disabled one has no button and cannot be opened. It is as it was again once
 * the plugin stops.
 *
 * @example
 *   await sidePanel.setOptions({ id: "Chat", enabled: false });
 */
async function setOptions(options: { readonly id: string; readonly enabled: boolean }) {
  await ideLink().sendMessage(PanelsMessageType.SET_SIDE_PANEL_OPTIONS, options);
}

/**
 * Whether a tool window is enabled.
 *
 * @example
 *   const { enabled } = await sidePanel.getOptions({ id: "Chat" });
 */
function getOptions({ id }: { readonly id: string }) {
  return ideLink().sendMessage(PanelsMessageType.READ_SIDE_PANEL_OPTIONS, { id });
}

/**
 * `chrome.sidePanel` over the IDE's tool windows.
 *
 * @example
 *   await sidePanel.open({ id: "Chat" });
 */
export const sidePanel = {
  open,
  close,
  setOptions,
  getOptions
} as const;
