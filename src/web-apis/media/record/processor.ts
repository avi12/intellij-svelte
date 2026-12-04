import { tapAudio } from "#src/web-apis/media/capture/stream.js";
import type { AudioChunk, MediaStreamTrack } from "#src/web-apis/media/capture/stream.js";

const BYTES_PER_SAMPLE = 2;
const MICROSECONDS_PER_SECOND = 1_000_000;

/** The web's `AudioData` for a mono 16-bit chunk, with the host's extras `data` (the bytes) and `level`. */
export class AudioData {
  readonly format = "s16";
  readonly numberOfChannels = 1;
  readonly numberOfFrames: number;
  readonly sampleRate: number;
  readonly timestamp: number;
  readonly duration: number;
  /** Not in a browser: the samples themselves, shared and not copied. */
  readonly data: Uint8Array<ArrayBuffer>;
  /** Not in a browser: how loud the chunk is, 0 (silence) to 1 (full scale). */
  readonly level: number;

  constructor({ pcm, level, sampleRate, timestamp }: AudioChunk) {
    this.data = pcm;
    this.level = level;
    this.sampleRate = sampleRate;
    this.timestamp = timestamp;
    this.numberOfFrames = pcm.length / BYTES_PER_SAMPLE;
    this.duration = Math.round((this.numberOfFrames / sampleRate) * MICROSECONDS_PER_SECOND);
  }

  allocationSize() {
    return this.data.length;
  }

  copyTo(destination: ArrayBufferView) {
    new Uint8Array(destination.buffer, destination.byteOffset, destination.byteLength).set(this.data);
  }

  /** Nothing to free: here as code written for a browser calls it. */
  close() {}
}

/**
 * The web's `MediaStreamTrackProcessor` for an audio track: its `readable` gives `AudioData` about every 50 ms and
 * closes when the track ends.
 *
 * @example
 * const [track] = stream.getAudioTracks();
 * if (track)
 *   for await (const audio of new MediaStreamTrackProcessor({ track }).readable) send(audio.data, audio.level);
 */
export class MediaStreamTrackProcessor {
  readonly readable: ReadableStream<AudioData>;

  constructor({ track }: { track: MediaStreamTrack }) {
    let untap: (() => void) | undefined;
    this.readable = new ReadableStream<AudioData>({
      start(controller) {
        untap = tapAudio({
          track,
          listener(chunk) {
            if (chunk) {
              controller.enqueue(new AudioData(chunk));
            } else {
              controller.close();
            }
          }
        });
      },
      cancel() {
        untap?.();
      }
    });
  }
}
