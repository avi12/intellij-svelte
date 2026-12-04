// What this folder gives plugins: chrome.tabs and chrome.windows.

export * from "./enums.ts";
export { tabs } from "./tabs.ts";
export type {
  Tab,
  TabChangeInfo,
  TabCreateProperties,
  TabQueryInfo,
  TabUpdateProperties,
  Window,
  WindowCreateData,
  WindowQueryOptions,
  WindowUpdateInfo
} from "./types.ts";
export { windows } from "./windows.ts";
