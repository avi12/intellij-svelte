// What this folder gives plugins: chrome.offscreen. Its messages are `runtime.sendMessage` and `runtime.onMessage`.
export * from "./enums.ts";
export type { MessageListener, MessageSender } from "./messaging.ts";
export { offscreen } from "./offscreen.ts";
export type { CreateDocumentParameters } from "./offscreen.ts";
