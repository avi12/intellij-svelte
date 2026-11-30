// The contract between the Node process and the Kotlin host: message names,
// what each carries, the UI operations and the native tags.

export { createIdeLink } from "./link.ts";
export type { IdeLink } from "./link.ts";
export { MessageType, PROTOCOL_VERSION } from "./names/message-type.ts";
export { commitSchema, OpKind, opSchema } from "./names/ops.ts";
export type { Commit, Operation } from "./names/ops.ts";
export { MessageIcon } from "./areas/ui/dialogs.ts";
export type { EditorState, OpenFile, ProjectInfo } from "./areas/editor/editor.ts";
export { NotificationType } from "./areas/ui/notifications.ts";
export type { Theme } from "./areas/platform/session.ts";
export type { IdeProtocolMap } from "./protocol-map.ts";
export { MESSAGE_SCHEMAS } from "./schemas/schemas.ts";
export { Tag } from "./names/tag.ts";
export { selectedEventSchema, selectedIndexEventSchema, valueEventSchema } from "./names/widget-events.ts";
export type { SelectedEvent, SelectedIndexEvent, ValueEvent } from "./names/widget-events.ts";
