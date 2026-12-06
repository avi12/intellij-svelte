import { tapVideo } from "#src/web-apis/media/capture/stream.js";
import type { MediaStreamTrack } from "#src/web-apis/media/capture/stream.js";
import type { VideoChunk } from "#src/web-apis/media/capture/video-frames.js";
import type { VideoSource } from "#src/web-apis/media/capture/video-source.js";

import { buildAvi } from "./avi.ts";
import type { JpegFrame } from "./avi.ts";

const MILLISECONDS_PER_SECOND = 1000;
const JPEG_QUALITY = 80;

/** What recording a camera takes. */
export interface VideoRecordingOptions {
  readonly track: MediaStreamTrack;
  readonly source: VideoSource;
  /** At most this many pictures a second are kept, which is what bounds the memory. */
  readonly framesPerSecond: number;
  /** Called when the track ended by itself. */
  onEnded(): void;
}

/**
 * Keeps up to `framesPerSecond` pictures of a camera, each encoded to a JPEG off-thread. A picture that arrives while
 * the last is still encoding is dropped, so there is at most one in flight, and memory grows only with the JPEGs kept.
 *
 * @example
 *   const recording = recordVideo({ track, source, framesPerSecond: 15, onEnded: () => recorder.stop() });
 *   const parts = await recording.finish();
 */
export function recordVideo({ track, source, framesPerSecond, onEnded }: VideoRecordingOptions) {
  const frames: JpegFrame[] = [];
  const gap = MILLISECONDS_PER_SECOND / framesPerSecond;
  let size = {
    width: 0,
    height: 0
  };
  let isPaused = false;
  let isEncoding = false;
  let failure: unknown;
  let pending: Promise<void> = Promise.resolve();
  let firstAt: number | undefined;
  let lastAt = 0;
  let pausedAt: number | undefined;
  let pausedTotal = 0;

  function keep(chunk: VideoChunk) {
    isEncoding = true;
    size = chunk;
    pending = source
      .encodeJpeg({
        picture: chunk,
        quality: JPEG_QUALITY
      })
      .then(jpeg => {
        frames.push(jpeg);
      })
      .catch((error: unknown) => {
        failure = error;
      })
      .finally(() => {
        isEncoding = false;
      });
  }

  const untap = tapVideo({
    track,
    listener(chunk) {
      if (!chunk) {
        onEnded();
        return;
      }

      const now = performance.now();
      const isDue = !isPaused && !isEncoding && (firstAt === undefined || now - lastAt >= gap);
      if (isDue) {
        firstAt ??= now;
        lastAt = now;
        keep(chunk);
      }
    }
  });

  return {
    pause() {
      isPaused = true;
      pausedAt = performance.now();
    },
    resume() {
      isPaused = false;
      pausedTotal += performance.now() - (pausedAt ?? performance.now());
      pausedAt = undefined;
    },
    async finish() {
      untap();
      await pending;

      if (failure) {
        throw failure;
      }

      // The pictures' own spacing tells the rate, so a slow camera still plays at the speed it recorded
      const milliseconds = ((lastAt - (firstAt ?? lastAt) - pausedTotal) * frames.length) / (frames.length - 1 || 1);
      const isTimed = frames.length > 1 && milliseconds > 0;
      return buildAvi({
        frames,
        width: size.width,
        height: size.height,
        framesPerSecond: isTimed ? (frames.length * MILLISECONDS_PER_SECOND) / milliseconds : framesPerSecond
      });
    }
  };
}

/** A camera being written down as JPEG pictures: `pause`, `resume`, and `finish`, which stops reading, waits for the picture being encoded, and gives the AVI as the parts of a `Blob`. */
export type VideoRecording = ReturnType<typeof recordVideo>;
