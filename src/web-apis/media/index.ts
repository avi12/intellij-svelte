// What this folder gives plugins: navigator.mediaDevices and what reads its streams, and speechSynthesis.

export { ImageCapture } from "./capture/image-capture.ts";
export { ImageData } from "./capture/image-data.ts";
export { MediaStream, MediaStreamTrack } from "./capture/stream.ts";
export type { MediaTrackSettings } from "./capture/stream.ts";
export { MediaDeviceInfo, mediaDevices } from "./devices.ts";
export type {
  Constraint,
  DisplayMediaStreamOptions,
  MediaStreamConstraints,
  MediaTrackConstraints,
  VideoTrackConstraints
} from "./devices.ts";
export * from "./enums.ts";
export { AudioData, MediaStreamTrackProcessor, VideoFrame } from "./record/processor.ts";
export { BlobEvent, MediaRecorder } from "./record/recorder.ts";
export type { MediaRecorderOptions } from "./record/recorder.ts";
export { speechSynthesis } from "./speech/synthesis.ts";
export { SpeechSynthesisErrorEvent, SpeechSynthesisEvent, SpeechSynthesisUtterance } from "./speech/utterance.ts";
export type { SpeechSynthesisVoice } from "./speech/utterance.ts";
