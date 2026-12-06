import { tapAudio, tapVideo } from "#src/web-apis/media/capture/stream.js";
import type { AudioChunk, MediaStreamTrack } from "#src/web-apis/media/capture/stream.js";
import type { VideoChunk } from "#src/web-apis/media/capture/video-frames.js";
import { MediaStreamTrackKind } from "#src/web-apis/media/enums.js";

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

/** The web's `VideoFrame` of a camera picture, with the host's extra `data` (the RGBA bytes, shared). */
export class VideoFrame {
  readonly format = "RGBA";
  readonly codedWidth: number;
  readonly codedHeight: number;
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly timestamp: number;
  /** Not in a browser: the pixels themselves, shared and not copied. */
  readonly data: Uint8Array<ArrayBuffer>;

  constructor({ data, width, height, timestamp }: VideoChunk) {
    this.data = data;
    this.codedWidth = width;
    this.displayWidth = width;
    this.codedHeight = height;
    this.displayHeight = height;
    this.timestamp = timestamp;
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
 * The web's `MediaStreamTrackProcessor`: its `readable` gives `AudioData` of a microphone about every 50 ms, or
 * `VideoFrame` of a camera as fast as the reader keeps up (pictures it is too slow for are dropped, not queued), and
 * closes when the track ends.
 *
 * @example
 * const [track] = stream.getAudioTracks();
 * if (track)
 *   for await (const audio of new MediaStreamTrackProcessor({ track }).readable) send(audio.data, audio.level);
 * // a camera: new MediaStreamTrackProcessor<VideoFrame>({ track: videoTrack })
 */
export class MediaStreamTrackProcessor<Data extends AudioData | VideoFrame = AudioData> {
  readonly readable: ReadableStream<Data>;

  constructor({ track }: { track: MediaStreamTrack }) {
    let untap: (() => void) | undefined;
    const isVideo = track.kind === MediaStreamTrackKind.VIDEO;
    this.readable = new ReadableStream<Data>({
      start(controller) {
        function hear(data: Data | null) {
          if (!data) {
            controller.close();
            return;
          }

          // A reader that is behind misses pictures: only the newest waits
          const isBehind = isVideo && (controller.desiredSize ?? 1) <= 0;
          if (!isBehind) {
            controller.enqueue(data);
          }
        }
        // The track's kind decides which of the two the caller named as `Data`
        untap = isVideo
          ? tapVideo({
              track,
              listener: chunk => hear(chunk && (new VideoFrame(chunk) as Data))
            })
          : tapAudio({
              track,
              listener: chunk => hear(chunk && (new AudioData(chunk) as Data))
            });
      },
      cancel() {
        untap?.();
      }
    });
  }
}
