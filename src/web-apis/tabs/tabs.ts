import { ideLink } from "#src/ide/connection.js";
import { TabsMessageType } from "#src/protocol/areas/web/windows/tabs.js";

import { parseArgument, toPath, WINDOW_ID_CURRENT } from "./arguments.ts";
import { tabActivated, tabCreated, tabRemoved, tabUpdated } from "./events.ts";
import { queryTabs } from "./query.ts";
import { allTabs, readSnapshot } from "./snapshot.ts";
import { createPropertiesSchema, queryInfoSchema, updatePropertiesSchema } from "./types.ts";
import type { Tab, TabCreateProperties, TabQueryInfo, TabUpdateProperties } from "./types.ts";

const TAB_ID_NONE = -1;

/**
 * The tabs that match a query, over every open project window.
 *
 * @example
 *   const [active] = await tabs.query({ active: true, currentWindow: true });
 */
async function query(queryInfo: TabQueryInfo = {}) {
  parseArgument({
    call: "tabs.query",
    schema: queryInfoSchema,
    value: queryInfo
  });
  return queryTabs({
    snapshot: await readSnapshot(),
    queryInfo
  });
}

/**
 * One tab by its id.
 *
 * @example
 *   const { path } = await tabs.get(tabId);
 */
async function get(tabId: number) {
  const tab = allTabs(await readSnapshot()).find(({ id }) => id === tabId);
  if (!tab) {
    throw new Error(`No tab with id: ${tabId}.`);
  }

  return tab;
}

/**
 * Opens a file in a tab: of this project unless `windowId` names another, and selected unless `active` is false.
 *
 * @example
 *   await tabs.create({ url: "/project/src/a.ts", pinned: true });
 */
async function create(createProperties: TabCreateProperties) {
  const { url, active = true, pinned = false, windowId } = createProperties;
  parseArgument({
    call: "tabs.create",
    schema: createPropertiesSchema,
    value: createProperties
  });
  const tabId = await ideLink().sendMessage(TabsMessageType.OPEN_TAB, {
    path: toPath(url),
    active,
    pinned,
    windowId: windowId === WINDOW_ID_CURRENT ? undefined : windowId
  });
  return get(tabId);
}

async function resolveTabId(tabId: number | undefined) {
  if (tabId !== undefined) {
    return tabId;
  }

  const [active] = await query({
    active: true,
    currentWindow: true
  });
  if (!active) {
    throw new Error("No tab is active: open a file, or pass a tab id");
  }

  return active.id;
}

// chrome's own two shapes, so the parameters stay positional
function update(updateProperties: TabUpdateProperties): Promise<Tab>;
function update(tabId: number, updateProperties: TabUpdateProperties): Promise<Tab>;
/**
 * Selects or pins a tab; without an id, the active tab of this project.
 *
 * @example
 *   await tabs.update(tabId, { pinned: true });
 */
async function update(...parameters: [TabUpdateProperties] | [number, TabUpdateProperties]) {
  const [tabId, properties] = parameters.length === 1 ? [undefined, parameters[0]] : parameters;
  parseArgument({
    call: "tabs.update",
    schema: updatePropertiesSchema,
    value: properties
  });
  const id = await resolveTabId(tabId);
  await ideLink().sendMessage(TabsMessageType.UPDATE_TAB, {
    tabId: id,
    ...properties
  });
  return get(id);
}

/**
 * Closes one tab or several.
 *
 * @example
 *   await tabs.remove([firstId, secondId]);
 */
async function remove(tabIds: number | number[]) {
  await ideLink().sendMessage(TabsMessageType.CLOSE_TABS, { tabIds: [tabIds].flat() });
}

/**
 * Rereads a tab's file from the disk, dropping unsaved changes; without an id, the active tab.
 *
 * @example
 *   await tabs.reload(tabId);
 */
async function reload(tabId?: number) {
  await ideLink().sendMessage(TabsMessageType.RELOAD_TAB, { tabId: await resolveTabId(tabId) });
}

/**
 * `chrome.tabs`: the files open in the editors of the IDE's project windows.
 *
 * @example
 *   tabs.onActivated.addListener(({ tabId }) => console.error(tabId));
 */
export const tabs = {
  TAB_ID_NONE,
  query,
  get,
  create,
  update,
  remove,
  reload,
  onCreated: tabCreated.event,
  onActivated: tabActivated.event,
  onUpdated: tabUpdated.event,
  onRemoved: tabRemoved.event
};
