import { z } from "zod";

import type { HostTab, HostWindow } from "#src/protocol/areas/web/windows/tabs.js";

import { WindowState } from "./enums.ts";
import type { WindowType } from "./enums.ts";

/** A file open in a window, as `chrome.tabs.Tab`; `path` and `fileType` are the IDE's own. */
export interface Tab extends HostTab {
  windowId: number;
}

/** An open project, as `chrome.windows.Window`; `name` and `basePath` are the project's. */
export interface Window extends Omit<HostWindow, "tabs"> {
  type: typeof WindowType.NORMAL;
  /** Only when asked for with `populate`. */
  tabs?: Tab[];
}

const patternsSchema = z.union([z.string(), z.array(z.string())]);

export const queryInfoSchema = z.strictObject({
  active: z.boolean().optional(),
  pinned: z.boolean().optional(),
  currentWindow: z.boolean().optional(),
  lastFocusedWindow: z.boolean().optional(),
  windowId: z.int().optional(),
  index: z.int().optional(),
  title: z.string().optional(),
  url: patternsSchema.optional()
});

export const createPropertiesSchema = z.strictObject({
  url: z.string().min(1),
  active: z.boolean().optional(),
  pinned: z.boolean().optional(),
  windowId: z.int().optional()
});

export const updatePropertiesSchema = z.strictObject({
  active: z.boolean().optional(),
  pinned: z.boolean().optional()
});

export const createDataSchema = z.strictObject({ url: z.string().min(1) });

export const updateInfoSchema = z.strictObject({
  focused: z.boolean().optional(),
  state: z.enum(WindowState).optional(),
  left: z.int().optional(),
  top: z.int().optional(),
  width: z.int().nonnegative().optional(),
  height: z.int().nonnegative().optional()
});

/** What `tabs.query` matches; `url` and `title` take `*` patterns. */
export type TabQueryInfo = z.input<typeof queryInfoSchema>;
/** What `tabs.create` takes: `url` is a file's path or `file:` URI. */
export type TabCreateProperties = z.input<typeof createPropertiesSchema>;
/** What `tabs.update` can change. */
export type TabUpdateProperties = z.input<typeof updatePropertiesSchema>;
/** What `windows.create` takes: `url` is a project folder's path or `file:` URI. */
export type WindowCreateData = z.input<typeof createDataSchema>;
/** What `windows.update` can change. */
export type WindowUpdateInfo = z.input<typeof updateInfoSchema>;
/** Whether `windows.get` and its siblings also give each window's tabs. */
export interface WindowQueryOptions {
  populate?: boolean | undefined;
}
/** What `tabs.onUpdated` says changed. */
export type TabChangeInfo = Partial<Pick<Tab, "pinned" | "title" | "url">>;
