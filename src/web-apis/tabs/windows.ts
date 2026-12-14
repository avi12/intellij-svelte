import { ideLink } from "#src/ide/connection.js";
import type { TabsSnapshot } from "#src/protocol/areas/web/windows/tabs.js";
import { TabsMessageType } from "#src/protocol/areas/web/windows/tabs.js";

import { parseArgument, toPath, WINDOW_ID_CURRENT, WINDOW_ID_NONE } from "./arguments.ts";
import { focusChanged, windowCreated, windowRemoved } from "./events.ts";
import { readSnapshot, toWindow } from "./snapshot.ts";
import { createDataSchema, updateInfoSchema } from "./types.ts";
import type { WindowCreateData, WindowQueryOptions, WindowUpdateInfo } from "./types.ts";

function pick({
  snapshot,
  windowId,
  populate
}: {
  snapshot: TabsSnapshot;
  windowId: number;
} & WindowQueryOptions) {
  const wantedId = windowId === WINDOW_ID_CURRENT ? snapshot.currentWindowId : windowId;
  const window = snapshot.windows.find(({ id }) => id === wantedId);
  if (!window) {
    throw new Error(`No window with id: ${windowId}.`);
  }

  return toWindow({
    window,
    populate
  });
}

// chrome's own shape, so the parameters stay positional
/**
 * One project window by its id, or this project's with `WINDOW_ID_CURRENT`.
 *
 * @example
 *   const { name, tabs } = await windows.get(windowId, { populate: true });
 */
async function get(windowId: number, { populate }: WindowQueryOptions = {}) {
  return pick({
    snapshot: await readSnapshot(),
    windowId,
    populate
  });
}

/**
 * Every open project window.
 *
 * @example
 *   const open = await windows.getAll({ populate: true });
 */
async function getAll({ populate }: WindowQueryOptions = {}) {
  const snapshot = await readSnapshot();
  return snapshot.windows.map(window =>
    toWindow({
      window,
      populate
    })
  );
}

/**
 * The window of the plugin's own project.
 *
 * @example
 *   const { basePath } = await windows.getCurrent();
 */
function getCurrent(options: WindowQueryOptions = {}) {
  return get(WINDOW_ID_CURRENT, options);
}

/**
 * The window that had the focus last.
 *
 * @example
 *   const { name } = await windows.getLastFocused();
 */
async function getLastFocused({ populate }: WindowQueryOptions = {}) {
  const snapshot = await readSnapshot();
  return pick({
    snapshot,
    windowId: snapshot.lastFocusedWindowId ?? snapshot.currentWindowId,
    populate
  });
}

/**
 * Opens a folder as a project in its own window, or focuses the window that has it. The IDE may first ask the user
 * whether to trust it.
 *
 * @example
 *   const { id } = await windows.create({ url: "/work/other-project" });
 */
async function create(createData: WindowCreateData) {
  parseArgument({
    call: "windows.create",
    schema: createDataSchema,
    value: createData
  });
  const windowId = await ideLink().sendMessage(TabsMessageType.OPEN_WINDOW, { path: toPath(createData.url) });
  return get(windowId);
}

async function resolveWindowId(windowId: number) {
  if (windowId !== WINDOW_ID_CURRENT) {
    return windowId;
  }

  const { currentWindowId } = await readSnapshot();
  return currentWindowId;
}

/**
 * Focuses, minimizes, maximizes, moves or resizes a window.
 *
 * @example
 *   await windows.update(windowId, { focused: true, state: WindowState.MAXIMIZED });
 */
async function update(windowId: number, updateInfo: WindowUpdateInfo) {
  parseArgument({
    call: "windows.update",
    schema: updateInfoSchema,
    value: updateInfo
  });
  const id = await resolveWindowId(windowId);
  await ideLink().sendMessage(TabsMessageType.UPDATE_WINDOW, {
    windowId: id,
    ...updateInfo
  });
  return get(id);
}

/**
 * Closes a window's project. Closing this project's window stops the plugin.
 *
 * @example
 *   await windows.remove(windowId);
 */
async function remove(windowId: number) {
  await ideLink().sendMessage(TabsMessageType.CLOSE_WINDOW, { windowId: await resolveWindowId(windowId) });
}

/**
 * `chrome.windows`: one window per open project.
 *
 * @example
 *   windows.onFocusChanged.addListener(windowId => console.error(windowId));
 */
export const windows = {
  WINDOW_ID_NONE,
  WINDOW_ID_CURRENT,
  get,
  getAll,
  getCurrent,
  getLastFocused,
  create,
  update,
  remove,
  onCreated: windowCreated.event,
  onRemoved: windowRemoved.event,
  onFocusChanged: focusChanged.event
};
