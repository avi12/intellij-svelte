// The closed sets of navigator.mediaDevices, MediaRecorder and speechSynthesis, which `intellij-svelte/enums` hands plugins.

/** `MediaDeviceInfo.kind`. `videoinput` is listed only once `enableCameras()` of `intellij-svelte/web-apis/devices` ran. */
export const MediaDeviceKind = {
  AUDIO_INPUT: "audioinput",
  AUDIO_OUTPUT: "audiooutput",
  VIDEO_INPUT: "videoinput"
} as const;

/** One of `MediaDeviceKind`'s values. */
export type MediaDeviceKind = (typeof MediaDeviceKind)[keyof typeof MediaDeviceKind];

/** `MediaStreamTrack.kind`. */
export const MediaStreamTrackKind = {
  AUDIO: "audio",
  VIDEO: "video"
} as const;

/** One of `MediaStreamTrackKind`'s values. */
export type MediaStreamTrackKind = (typeof MediaStreamTrackKind)[keyof typeof MediaStreamTrackKind];

/** `MediaStreamTrack.readyState`. */
export const MediaStreamTrackState = {
  LIVE: "live",
  ENDED: "ended"
} as const;

/** One of `MediaStreamTrackState`'s values. */
export type MediaStreamTrackState = (typeof MediaStreamTrackState)[keyof typeof MediaStreamTrackState];

/** A shared video track's `displaySurface`: a whole screen, or one of the IDE's own windows. */
export const DisplayCaptureSurfaceType = {
  MONITOR: "monitor",
  WINDOW: "window"
} as const;

/** One of `DisplayCaptureSurfaceType`'s values. */
export type DisplayCaptureSurfaceType = (typeof DisplayCaptureSurfaceType)[keyof typeof DisplayCaptureSurfaceType];

/** `MediaRecorder.state`. */
export const RecordingState = {
  INACTIVE: "inactive",
  RECORDING: "recording",
  PAUSED: "paused"
} as const;

/** One of `RecordingState`'s values. */
export type RecordingState = (typeof RecordingState)[keyof typeof RecordingState];

/** What `MediaRecorder` can write: Node has no compressed audio encoder, and video is Motion JPEG. */
export const RecorderMimeType = {
  /** A WAV file (16-bit PCM). */
  WAV: "audio/wav",
  /** The bare 16-bit little-endian samples. */
  PCM: "audio/pcm",
  /** A Motion JPEG AVI of a camera track (no sound), written whole when the recorder stops. */
  AVI: "video/x-msvideo"
} as const;

/** One of `RecorderMimeType`'s values. */
export type RecorderMimeType = (typeof RecorderMimeType)[keyof typeof RecorderMimeType];

/** `SpeechSynthesisErrorEvent.error`. */
export const SpeechSynthesisErrorCode = {
  CANCELED: "canceled",
  INTERRUPTED: "interrupted",
  SYNTHESIS_FAILED: "synthesis-failed",
  SYNTHESIS_UNAVAILABLE: "synthesis-unavailable"
} as const;

/** One of `SpeechSynthesisErrorCode`'s values. */
export type SpeechSynthesisErrorCode = (typeof SpeechSynthesisErrorCode)[keyof typeof SpeechSynthesisErrorCode];
