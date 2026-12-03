import { ideLink } from "#src/ide/connection.js";
import { AudioInputFailure } from "#src/protocol/areas/platform/audio.js";
import type { AudioDevice, AudioFailure, AudioInputEvent } from "#src/protocol/areas/platform/audio.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { nextAudioId } from "./audio-id.ts";

export { AudioInputFailure };
export type { AudioDevice };

const DEFAULT_SAMPLE_RATE = 16_000;

/** A microphone that could not be opened or stopped; `reason` says which of the closed set, `message` is for the user. */
export class AudioInputError extends Error {
  override readonly name: string = "AudioInputError";
  readonly reason: AudioInputFailure;

  constructor({ reason, message }: AudioFailure) {
    super(message);
    this.reason = reason;
  }
}

/** One chunk of microphone audio: mono 16-bit little-endian PCM and how loud it was, 0 (silence) to 1 (full scale). */
export interface AudioInputData {
  readonly pcm: Uint8Array;
  readonly level: number;
}

/** What `AudioInput.open` takes. */
export interface AudioInputOptions {
  /** Frames per second, 16 000 by default. */
  readonly sampleRate?: number;
  /** The `id` of a device from `listAudioInputs`; the system's default microphone when left out. */
  readonly deviceId?: string;
}

const live = new Map<number, AudioInput>();

/** Hands what the host captured to the microphone it came from; `runPlugin` calls it. */
export function routeAudioInputEvent({ audioId, pcm, level, error }: AudioInputEvent) {
  const input = live.get(audioId);
  if (!input) {
    return;
  }

  if (error) {
    live.delete(audioId);
    input.fail(new AudioInputError(error));
    return;
  }

  input.ondata?.({
    pcm: Uint8Array.from(Buffer.from(pcm, "base64")),
    level
  });
}

/**
 * The microphones of the host, by the name the system gives them.
 *
 * @example
 * const devices = await listAudioInputs();
 * const input = await AudioInput.open({ deviceId: devices[0]?.id });
 */
export async function listAudioInputs() {
  return await ideLink().sendMessage(MessageType.LIST_AUDIO_INPUTS);
}

/**
 * A microphone line of the host (a `javax.sound.sampled` `TargetDataLine`): mono 16-bit PCM arrives in `ondata`
 * about every 50 ms with its level, until `close`.
 *
 * @example
 * const input = await AudioInput.open({ sampleRate: 16_000 });
 * input.ondata = ({ pcm, level }) => send(pcm, level);
 * input.onerror = error => notify(error.message);
 */
export class AudioInput {
  /** Hears each chunk the microphone captures. */
  ondata: ((event: AudioInputData) => void) | null = null;
  /** Hears the failure that ended the stream (the device went away); the input is closed by then. */
  onerror: ((error: AudioInputError) => void) | null = null;
  private readonly audioId: number;
  private isClosed = false;

  private constructor(audioId: number) {
    this.audioId = audioId;
  }

  /** Opens a microphone. It rejects with an `AudioInputError` whose `reason` tells denied, missing, busy or other. */
  static async open({ sampleRate = DEFAULT_SAMPLE_RATE, deviceId }: AudioInputOptions = {}) {
    const audioId = nextAudioId();
    const input = new AudioInput(audioId);
    // Registered first: the host may send audio before its answer is read.
    live.set(audioId, input);
    try {
      const { failure } = await ideLink().sendMessage(MessageType.OPEN_AUDIO_INPUT, {
        audioId,
        sampleRate,
        deviceId: deviceId ?? null
      });
      if (failure) {
        throw new AudioInputError(failure);
      }
    } catch (error) {
      live.delete(audioId);
      throw error instanceof AudioInputError
        ? error
        : new AudioInputError({
            reason: AudioInputFailure.FAILED,
            message: error instanceof Error ? error.message : String(error)
          });
    }

    return input;
  }

  /** Stops the microphone and releases the line. */
  close() {
    if (this.isClosed) {
      return;
    }

    this.isClosed = true;
    live.delete(this.audioId);
    ideLink().notify(MessageType.CLOSE_AUDIO, { audioId: this.audioId });
  }

  /** What the routing calls when the host reports the stream ended. */
  fail(error: AudioInputError) {
    this.isClosed = true;
    this.onerror?.(error);
  }
}
