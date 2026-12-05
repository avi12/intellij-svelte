import type { PluginFeatureContext } from "#src/app/feature.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { PictureInPictureWindow } from "#src/web-apis/picture-in-picture/floating-window.js";

/** Hands what happens to the floating window to the window the plugin holds. */
export function pictureInPictureFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.PICTURE_IN_PICTURE_EVENT, ({ data }) => PictureInPictureWindow.report(data));
}
