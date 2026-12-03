// Speakers and microphones of the IDE's host, as PCM: the plugin decodes and encodes, the host plays and records.

export { AudioInput, AudioInputError, AudioInputFailure, listAudioInputs } from "./audio-input.ts";
export type { AudioDevice, AudioInputData, AudioInputOptions } from "./audio-input.ts";
export { AudioOutput } from "./audio-output.ts";
export type { PcmFormat } from "./audio-output.ts";
export { AudioPlayer } from "./audio-player.ts";
export type { AudioClip, AudioPlayerOptions } from "./audio-player.ts";
