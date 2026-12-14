import { ideLink } from "#src/ide/connection.js";
import { AudioOutputCommand } from "#src/protocol/areas/platform/audio.js";
import { AudioMessageType } from "#src/protocol/areas/platform/audio.js";

import { nextAudioId } from "./audio-id.ts";

/** How PCM is laid out: 16-bit little-endian samples, the channels interleaved. */
export interface PcmFormat {
  /** Frames per second. */
  readonly sampleRate: number;
  /** Samples per frame: 1 for mono, 2 for stereo. */
  readonly channels: number;
}

/** What `AudioOutput.open` takes. */
export interface AudioOutputOptions extends PcmFormat {
  /** The `deviceId` of a speaker from `navigator.mediaDevices.enumerateDevices()`; the default one when left out. */
  readonly deviceId?: string;
}

/** The most bytes one message to the host carries, so a long clip never stalls the link or the IDE. */
const MAX_WRITE_BYTES = 32_768;

/**
 * A speaker line of the IDE's host (a `javax.sound.sampled` `SourceDataLine`): PCM goes in with `write`, plays in
 * order and is never decoded or resampled here. Open one with `AudioOutput.open`; it holds a line until `close`.
 *
 * @example
 * const output = await AudioOutput.open({ sampleRate: 24_000, channels: 1 });
 * output.write(pcm);
 * const { playedFrames } = await output.status();
 */
export class AudioOutput {
  readonly format: PcmFormat;
  private readonly audioId: number;
  private isClosed = false;

  private constructor({ audioId, format }: { audioId: number; format: PcmFormat }) {
    this.audioId = audioId;
    this.format = format;
  }

  /**
   * Opens the default speakers for a format. It rejects with a message that names the fix when the host has no
   * output device, or none that plays the format.
   */
  static async open({ deviceId, ...format }: AudioOutputOptions) {
    const audioId = nextAudioId();
    await ideLink().sendMessage(AudioMessageType.OPEN_AUDIO_OUTPUT, {
      audioId,
      sampleRate: format.sampleRate,
      channels: format.channels,
      deviceId: deviceId || null
    });
    return new AudioOutput({
      audioId,
      format
    });
  }

  /** Queues PCM behind what is queued; the host plays it on its own thread, so this never waits for the speakers. */
  write(pcm: Uint8Array) {
    if (this.isClosed) {
      return;
    }

    for (let offset = 0; offset < pcm.length; offset += MAX_WRITE_BYTES) {
      const chunk = pcm.subarray(offset, offset + MAX_WRITE_BYTES);
      ideLink().notify(AudioMessageType.WRITE_AUDIO_OUTPUT, {
        audioId: this.audioId,
        pcm: Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).toString("base64")
      });
    }
  }

  /** Drops what is queued and playing; the frame counts of `status` start again from 0. */
  flush() {
    this.control(AudioOutputCommand.FLUSH);
  }

  /** Holds playback where it is; what is queued stays queued. */
  pause() {
    this.control(AudioOutputCommand.PAUSE);
  }

  /** Plays on after `pause`. */
  resume() {
    this.control(AudioOutputCommand.RESUME);
  }

  /** How many frames were written and how many the speakers have played, both counted since the last `flush`. */
  status() {
    return ideLink().sendMessage(AudioMessageType.AUDIO_OUTPUT_STATUS, { audioId: this.audioId });
  }

  /** Releases the line. Writing to a closed output does nothing. */
  close() {
    if (this.isClosed) {
      return;
    }

    this.isClosed = true;
    ideLink().notify(AudioMessageType.CLOSE_AUDIO, { audioId: this.audioId });
  }

  private control(command: AudioOutputCommand) {
    if (this.isClosed) {
      return;
    }

    ideLink().notify(AudioMessageType.CONTROL_AUDIO_OUTPUT, {
      audioId: this.audioId,
      command
    });
  }
}
