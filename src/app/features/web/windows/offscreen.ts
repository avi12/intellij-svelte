import type { PluginFeatureContext } from "#src/app/feature.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { receiveFromDocument } from "#src/web-apis/offscreen/messaging.js";
import { runtime } from "#src/web-apis/runtime/runtime.js";

/** Hands what the offscreen document posts to `runtime.onMessage` and to who waits for its answer. */
export function offscreenFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.OFFSCREEN_MESSAGE, ({ data }) =>
    receiveFromDocument({
      message: data.message,
      sender: () => ({ id: runtime.id })
    })
  );
}
