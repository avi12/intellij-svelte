// Typed message passing over a transport, shaped like @webext-core/messaging.
// Nothing here uses runes, so a Node process loads it as well as the
// window.

export { CapabilityUnavailableError } from "./capability-error.ts";
export type { RequestFrame, ResponseFrame } from "./frame.ts";
export { requestFrameSchema, responseFrameSchema } from "./frame.ts";
export type { Messaging, MessagingOptions, MessagingSetup } from "./messaging.ts";
export { defineMessaging, MessagingClosedError, MessagingError } from "./messaging.ts";
export type {
  GetDataType,
  GetReturnType,
  Message,
  MessageHandler,
  ProtocolWithReturn,
  RemoveListener,
  SendArguments,
  SendOptions
} from "./protocol-map.ts";
