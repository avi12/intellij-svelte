// What this folder gives plugins: IdleDetector, navigator.userAgentData, pagehide, and chrome.runtime,
// chrome.management and chrome.proxy for what the web cannot express.
export * from "./enums.ts";
export { IdleDetector } from "./idle-detector.ts";
export type { IdleOptions } from "./idle-detector.ts";
export type { InstalledDetails } from "./lifecycle.ts";
export { management } from "./management.ts";
export type { ExtensionInfo } from "./management.ts";
export { addEventListener, removeEventListener } from "./page-hide.ts";
export { proxy } from "./proxy.ts";
export type { ProxyConfig } from "./proxy.ts";
export { runtime } from "./runtime.ts";
export { userAgentData } from "./user-agent-data.ts";
