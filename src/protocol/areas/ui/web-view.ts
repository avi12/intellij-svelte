import { z } from "zod";

import type { ProtocolWithReturn } from "#src/messaging/protocol-map.js";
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

/** Why a `WebView` shows no page: the IDE has no built-in browser, has it turned off, or it could not start. */
export const WebViewUnavailableReason = {
  NO_BROWSER: "noBrowser",
  BROWSER_DISABLED: "browserDisabled",
  FAILED: "failed"
} as const;

/** What a web view reports when it cannot show its page. */
export const webViewUnavailableEventSchema = z.object({
  reason: z.enum(WebViewUnavailableReason),
  message: z.string()
});

/** The payload of a web view's `onunavailable`: the reason, and the sentence the view shows. */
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
