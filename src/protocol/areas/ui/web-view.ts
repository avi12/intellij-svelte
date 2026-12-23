import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
import { Capability } from "#src/protocol/names/capability.js";
import { nonNegativeSchema, nothingSchema } from "#src/protocol/schemas/message-schemas.js";
import type { MessageSchemas } from "#src/protocol/schemas/message-schemas.js";

/** A web page inside the IDE: the app sends `postWebViewMessage`; what the page posts comes back as the widget's `message` event. */
export const WebViewMessageType = {
  POST_WEB_VIEW_MESSAGE: "postWebViewMessage"
} as const;

/** Anything JSON can say. */
export const webViewMessageSchema = z.json();

/** Data for the page of one web view, named by the id of its element. */
const postWebViewMessageSchema = z.object({
  id: nonNegativeSchema,
  message: webViewMessageSchema
});

/** What a web view reports when its page posts a message. */
export const webViewMessageEventSchema = z.object({ data: z.json() });

/** What a web view reports when it cannot show its page, in the words of a failed answer (`src/messaging/frame.ts`). */
export const webViewUnavailableEventSchema = z.object({
  message: z.string(),
  missing: z.enum(Capability).nullable()
});

/**
 * The payload of a web view's `onunavailable`: the sentence the view shows, and `missing`, the capability the project
 * lacks (`"browser"`: the IDE has none, or runs with it off), or null when its browser is there and did not start.
 */
export type WebViewUnavailableEvent = z.infer<typeof webViewUnavailableEventSchema>;
/** The payload carrying data to a page. */
type PostWebViewMessage = z.infer<typeof postWebViewMessageSchema>;
/** What travels between a page and the plugin, either way: anything JSON can say. */
export type WebViewMessage = PostWebViewMessage["message"];
/** The payload of a web view's `onmessage`: what the page posted. */
export type WebViewMessageEvent = z.infer<typeof webViewMessageEventSchema>;

/** What each message of this area carries and what answering it returns. */
export interface WebViewProtocolMap {
  [WebViewMessageType.POST_WEB_VIEW_MESSAGE]: ProtocolWithReturn<PostWebViewMessage, void>;
}

export const WEB_VIEW_SCHEMAS = {
  [WebViewMessageType.POST_WEB_VIEW_MESSAGE]: {
    data: postWebViewMessageSchema,
    returns: nothingSchema
  }
} as const satisfies Record<keyof WebViewProtocolMap, MessageSchemas>;
