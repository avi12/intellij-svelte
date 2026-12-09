import type { PluginFeatureContext } from "#src/app/feature.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { routeMicrophoneEvent } from "#src/web-apis/media/capture/microphone.js";

/** Hands what a microphone captured, and the failure that ended one, to its track. */
export function mediaFeature({ link }: PluginFeatureContext) {
  link.onMessage(MessageType.AUDIO_INPUT_EVENT, ({ data }) => routeMicrophoneEvent(data));
}
