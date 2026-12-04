import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { ImageCapture } from "./capture/image-capture.ts";
import { MediaStream, MediaStreamTrack } from "./capture/stream.ts";
import { MediaDeviceInfo, mediaDevices } from "./devices.ts";
import { AudioData, MediaStreamTrackProcessor } from "./record/processor.ts";
import { BlobEvent, MediaRecorder } from "./record/recorder.ts";
import { speechSynthesis } from "./speech/synthesis.ts";
import { SpeechSynthesisErrorEvent, SpeechSynthesisEvent, SpeechSynthesisUtterance } from "./speech/utterance.ts";

/** What this group puts where a browser has it. */
export const MEDIA_GLOBALS: WebGlobals = {
  global: {
    AudioData,
    BlobEvent,
    ImageCapture,
    MediaDeviceInfo,
    MediaRecorder,
    MediaStream,
    MediaStreamTrack,
    MediaStreamTrackProcessor,
    speechSynthesis,
    SpeechSynthesisErrorEvent,
    SpeechSynthesisEvent,
    SpeechSynthesisUtterance
  },
  navigator: {
    mediaDevices
  }
};
