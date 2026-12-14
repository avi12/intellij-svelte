import { nextAudioId } from "#src/audio/audio-id.js";
import { ideLink } from "#src/ide/connection.js";
import { AudioInputFailure } from "#src/protocol/areas/platform/audio.js";
import type { AudioFailure, AudioInputEvent } from "#src/protocol/areas/platform/audio.js";
import { AudioMessageType } from "#src/protocol/areas/platform/audio.js";
import { MediaStreamTrackKind } from "#src/web-apis/media/enums.js";
import { mediaError, MediaErrorName } from "#src/web-apis/media/errors.js";

import { endTrack, MediaStreamTrack, pushAudio } from "./stream.ts";

const BITS_PER_SAMPLE = 16;
const BYTES_PER_SAMPLE = 2;
const MICROSECONDS_PER_SECOND = 1_000_000;

const FAILURE_NAMES = {
  [AudioInputFailure.DENIED]: MediaErrorName.NOT_ALLOWED,
  [AudioInputFailure.MISSING]: MediaErrorName.NOT_FOUND,
  [AudioInputFailure.BUSY]: MediaErrorName.NOT_READABLE,
  [AudioInputFailure.FAILED]: MediaErrorName.NOT_READABLE
} as const;

interface LiveMicrophone {
  hear(event: AudioInputEvent): void;
}

const live = new Map<number, LiveMicrophone>();

/** Hands what the host captured to the track it came from. */
export function routeMicrophoneEvent(event: AudioInputEvent) {
  live.get(event.audioId)?.hear(event);
}

function failureError({ reason, message }: AudioFailure) {
  return mediaError({
    name: FAILURE_NAMES[reason],
    message
  });
}

/** Opens a microphone of the host as a live audio track; it rejects with the `DOMException` a browser would. */
export async function openMicrophone({
  deviceId,
  label,
  sampleRate
}: {
  deviceId: string | null;
  label: string;
  sampleRate: number;
}) {
  const audioId = nextAudioId();
  // Chunks and failures that arrive before the answer is read are kept for the track that is about to exist
  const early: AudioInputEvent[] = [];
  live.set(audioId, { hear: event => early.push(event) });
  try {
    const { failure } = await ideLink().sendMessage(AudioMessageType.OPEN_AUDIO_INPUT, {
      audioId,
      sampleRate,
      deviceId
    });
    if (failure) {
      throw failureError(failure);
    }
  } catch (error) {
    live.delete(audioId);
    throw error instanceof DOMException
      ? error
      : mediaError({
          name: MediaErrorName.NOT_READABLE,
          message: error instanceof Error ? error.message : String(error)
        });
  }

  const track = new MediaStreamTrack({
    kind: MediaStreamTrackKind.AUDIO,
    label,
    settings: {
      deviceId: deviceId ?? "default",
      sampleRate,
      channelCount: 1,
      sampleSize: BITS_PER_SAMPLE
    },
    release() {
      live.delete(audioId);
      ideLink().notify(AudioMessageType.CLOSE_AUDIO, { audioId });
    }
  });
  let frames = 0;
  const microphone: LiveMicrophone = {
    hear({ pcm, level, error }) {
      if (error) {
        live.delete(audioId);
        endTrack(track);
        return;
      }

      // Decoded once: every listener of the track reads the same bytes
      const bytes = Buffer.from(pcm, "base64");
      const timestamp = Math.round((frames / sampleRate) * MICROSECONDS_PER_SECOND);
      frames += bytes.length / BYTES_PER_SAMPLE;
      pushAudio({
        track,
        chunk: {
          pcm: bytes,
          level,
          sampleRate,
          timestamp
        }
      });
    }
  };
  live.set(audioId, microphone);
  // After the caller has had its turn to listen
  setImmediate(() => {
    for (const event of early) {
      microphone.hear(event);
    }
  });
  return track;
}
