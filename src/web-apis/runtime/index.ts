// What this folder gives plugins: IdleDetector, navigator.userAgentData, pagehide, and chrome.runtime,
// chrome.management and chrome.proxy for what the web cannot express.
export * from "./enums.ts";
export { IdleDetector } from "./environment/idle-detector.ts";
export type { IdleOptions } from "./environment/idle-detector.ts";
export type { InstalledDetails } from "./lifecycle.ts";
export { management } from "./management.ts";
export type { ExtensionInfo } from "./management.ts";
export { addEventListener, removeEventListener } from "./environment/page-hide.ts";
export { proxy } from "./proxy.ts";
export type { ProxyConfig } from "./proxy.ts";
export { runtime } from "./runtime.ts";
export { userAgentData } from "./environment/user-agent-data.ts";
