// Web APIs backed by the IDE, in the shapes a frontend engineer knows. Each
// is a named export of its own module, so a plugin bundles only what it uses.

export { clipboard } from "./page/clipboard.ts";
export { alert, confirm, prompt } from "./page/dialogs.ts";
export { installWebApis } from "./install.ts";
export { matchMedia, MediaQueryList, MediaQueryListEvent } from "./page/match-media.ts";
export { Notification, NotificationClickEvent } from "./notifications/notification.ts";
export type { NotificationAction, NotificationOptions } from "./notifications/notification.ts";
export { localStorage, projectStorage, sessionStorage, Storage, StorageScope } from "./storage/storage.ts";
export { NotificationType } from "#src/protocol/areas/ui/notifications.js";
