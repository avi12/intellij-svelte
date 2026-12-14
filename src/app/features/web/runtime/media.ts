import type { PluginFeatureContext } from "#src/app/feature.js";
import { AudioMessageType } from "#src/protocol/areas/platform/audio.js";
import { routeMicrophoneEvent } from "#src/web-apis/media/capture/microphone.js";

/** Hands what a microphone captured, and the failure that ended one, to its track. */
export function mediaFeature({ link }: PluginFeatureContext) {
  link.onMessage(AudioMessageType.AUDIO_INPUT_EVENT, ({ data }) => routeMicrophoneEvent(data));
}
