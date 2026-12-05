// Web APIs backed by the IDE, in the shapes a frontend engineer knows. Each
// is a named export of its own module, so a plugin bundles only what it uses.

export { clipboard } from "./page/clipboard.ts";
export { ClipboardItem } from "./page/clipboard-item.ts";
export { document } from "./page/document.ts";
export * from "./page/enums.ts";
export { queryLocalFonts } from "./page/fonts.ts";
export type { FontData, FontQueryOptions } from "./page/fonts.ts";
export { open } from "./page/window.ts";
export { alert, confirm, prompt } from "./page/dialogs.ts";
export { installWebApis } from "./install.ts";
export { matchMedia, MediaQueryList, MediaQueryListEvent } from "./page/match-media.ts";
export { Notification, NotificationClickEvent } from "./notifications/notification.ts";
export type { NotificationAction, NotificationOptions } from "./notifications/notification.ts";
export { NotificationType } from "#src/protocol/areas/ui/notifications.js";

// One line per group of web APIs; each folder's index says what it gives.
export type * from "./ambient.ts";
export type { ChromeEvent } from "./events.ts";
export * from "./badge/index.ts";
export * from "./bookmarks/index.ts";
export * from "./commands/index.ts";
export * from "./device/index.ts";
export * from "./downloads/index.ts";
export * from "./files/index.ts";
export * from "./indexeddb/index.ts";
export * from "./media/index.ts";
export * from "./network/index.ts";
export * from "./origin/index.ts";
export * from "./offscreen/index.ts";
export * from "./panels/index.ts";
export * from "./picture-in-picture/index.ts";
export * from "./printing/index.ts";
export * from "./runtime/index.ts";
export * from "./screens/index.ts";
export * from "./storage/index.ts";
export * from "./tabs/index.ts";
export * from "./workers/index.ts";
