import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { nonNegativeSchema, nothingSchema, optionalTextSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";
import { WindowState } from "#src/web-apis/tabs/enums.js";

/** The messages of chrome.tabs and chrome.windows. */
export const TabsMessageType = {
  READ_TABS: "readTabs",
  WATCH_TABS: "watchTabs",
  TABS_CHANGED: "tabsChanged",
  OPEN_TAB: "openTab",
  UPDATE_TAB: "updateTab",
  CLOSE_TABS: "closeTabs",
  RELOAD_TAB: "reloadTab",
  OPEN_WINDOW: "openWindow",
  UPDATE_WINDOW: "updateWindow",
  CLOSE_WINDOW: "closeWindow"
} as const;

const tabSchema = z.object({
  id: nonNegativeSchema,
  index: nonNegativeSchema,
  active: z.boolean(),
  pinned: z.boolean(),
  title: z.string(),
  url: z.string(),
  path: z.string(),
  fileType: z.string()
});

const windowSchema = z.object({
  id: nonNegativeSchema,
  focused: z.boolean(),
  state: z.enum(WindowState),
  left: z.int(),
  top: z.int(),
  width: nonNegativeSchema,
  height: nonNegativeSchema,
  name: z.string(),
  basePath: optionalTextSchema,
  tabs: z.array(tabSchema)
});

/** Every open project window with its tabs, in one read. */
const snapshotSchema = z.object({
  windows: z.array(windowSchema),
  /** The window of the plugin's own project. */
  currentWindowId: nonNegativeSchema,
  lastFocusedWindowId: nonNegativeSchema.nullable()
});

const watchSchema = z.object({ isWatching: z.boolean() });

const openTabSchema = z.object({
  path: z.string().min(1),
  active: z.boolean(),
  pinned: z.boolean(),
  windowId: nonNegativeSchema.optional()
});

const tabIdSchema = z.object({ tabId: nonNegativeSchema });
const updateTabSchema = tabIdSchema.extend({
  active: z.boolean().optional(),
  pinned: z.boolean().optional()
});
const closeTabsSchema = z.object({ tabIds: z.array(nonNegativeSchema) });
const openWindowSchema = z.object({ path: z.string().min(1) });
const windowIdSchema = z.object({ windowId: nonNegativeSchema });
const updateWindowSchema = windowIdSchema.extend({
  focused: z.boolean().optional(),
  state: z.enum(WindowState).optional(),
  left: z.int().optional(),
  top: z.int().optional(),
  width: nonNegativeSchema.optional(),
  height: nonNegativeSchema.optional()
});

/** The payload of every window and tab. */
export type TabsSnapshot = z.infer<typeof snapshotSchema>;
/** One tab as the host reports it. */
export type HostTab = z.infer<typeof tabSchema>;
/** One window as the host reports it. */
export type HostWindow = z.infer<typeof windowSchema>;
/** The payload that starts or stops the reports. */
type WatchTabs = z.infer<typeof watchSchema>;
/** The payload that opens a file in a tab. */
type OpenTab = z.infer<typeof openTabSchema>;
/** The payload naming one tab. */
type TabId = z.infer<typeof tabIdSchema>;
/** The payload that changes a tab. */
type UpdateTab = z.infer<typeof updateTabSchema>;
/** The payload naming the tabs to close. */
type CloseTabs = z.infer<typeof closeTabsSchema>;
/** The payload naming the folder to open as a project. */
type OpenWindow = z.infer<typeof openWindowSchema>;
/** The payload naming one window. */
type WindowId = z.infer<typeof windowIdSchema>;
/** The payload that changes a window. */
export type UpdateWindow = z.infer<typeof updateWindowSchema>;

/** What each message of this area carries and what answering it returns. */
export interface TabsProtocolMap {
  [TabsMessageType.READ_TABS]: ProtocolWithReturn<void, TabsSnapshot>;
  [TabsMessageType.WATCH_TABS]: ProtocolWithReturn<WatchTabs, void>;
  [TabsMessageType.TABS_CHANGED]: ProtocolWithReturn<TabsSnapshot, void>;
  [TabsMessageType.OPEN_TAB]: ProtocolWithReturn<OpenTab, number>;
  [TabsMessageType.UPDATE_TAB]: ProtocolWithReturn<UpdateTab, void>;
  [TabsMessageType.CLOSE_TABS]: ProtocolWithReturn<CloseTabs, void>;
  [TabsMessageType.RELOAD_TAB]: ProtocolWithReturn<TabId, void>;
  [TabsMessageType.OPEN_WINDOW]: ProtocolWithReturn<OpenWindow, number>;
  [TabsMessageType.UPDATE_WINDOW]: ProtocolWithReturn<UpdateWindow, void>;
  [TabsMessageType.CLOSE_WINDOW]: ProtocolWithReturn<WindowId, void>;
}

export const TABS_SCHEMAS = {
  [TabsMessageType.READ_TABS]: {
    data: nothingSchema,
    returns: snapshotSchema
  },
  [TabsMessageType.WATCH_TABS]: {
    data: watchSchema,
    returns: nothingSchema
  },
  [TabsMessageType.TABS_CHANGED]: {
    data: snapshotSchema,
    returns: nothingSchema
  },
  [TabsMessageType.OPEN_TAB]: {
    data: openTabSchema,
    returns: nonNegativeSchema
  },
  [TabsMessageType.UPDATE_TAB]: {
    data: updateTabSchema,
    returns: nothingSchema
  },
  [TabsMessageType.CLOSE_TABS]: {
    data: closeTabsSchema,
    returns: nothingSchema
  },
  [TabsMessageType.RELOAD_TAB]: {
    data: tabIdSchema,
    returns: nothingSchema
  },
  [TabsMessageType.OPEN_WINDOW]: {
    data: openWindowSchema,
    returns: nonNegativeSchema
  },
  [TabsMessageType.UPDATE_WINDOW]: {
    data: updateWindowSchema,
    returns: nothingSchema
  },
  [TabsMessageType.CLOSE_WINDOW]: {
    data: windowIdSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof TabsProtocolMap, MessageSchemas>;
