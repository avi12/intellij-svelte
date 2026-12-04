// Speakers of the IDE's host, as PCM: the plugin decodes, the host plays. Microphones are navigator.mediaDevices.

export { AudioOutput } from "./audio-output.ts";
export type { AudioOutputOptions, PcmFormat } from "./audio-output.ts";
export { AudioPlayer } from "./audio-player.ts";
export type { AudioClip, AudioPlayerOptions } from "./audio-player.ts";
