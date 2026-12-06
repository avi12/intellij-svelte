const MICROSECONDS_PER_MILLISECOND = 1000;

/** One picture of a camera: `width * height` pixels of red, green, blue, opaque, top row first. */
export interface VideoChunk {
  readonly data: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
  /** Microseconds since the first listener started to read the track. */
  readonly timestamp: number;
}

/** What a video source hands the library: the next picture newer than `after`, or `null` once it is closed. */
export interface FrameReader {
  next(after: number): Promise<{
    readonly data: Uint8Array<ArrayBuffer>;
    readonly width: number;
    readonly height: number;
    readonly sequence: number;
  } | null>;
}

/** Hears a track's pictures, and `null` once it ended. */
export type VideoListener = (chunk: VideoChunk | null) => void;

/** What a video track keeps: reads pictures while somebody listens, and only then. */
export interface VideoPump {
  tap(listener: VideoListener): () => void;
  /** Ends every listener; the reader is released by the track. */
  end(): void;
}

/**
 * Reads pictures one at a time while at least one listener is attached, and hands every listener the same bytes.
 * Nothing is read, buffered or queued while nobody listens, so a slow listener only misses pictures.
 *
 * @example
 *   const pump = createVideoPump({ reader, onEnd: () => track.stop() });
 */
export function createVideoPump({ reader, onEnd }: { reader: FrameReader; onEnd(): void }) {
  const listeners = new Set<VideoListener>();
  let isReading = false;
  let isOver = false;

  function end() {
    isOver = true;
    const heard = [...listeners];
    listeners.clear();
    for (const listener of heard) {
      listener(null);
    }
  }

  async function read() {
    isReading = true;
    const started = performance.now();
    let after = 0;
    try {
      while (listeners.size > 0 && !isOver) {
        const frame = await reader.next(after);
        if (!frame) {
          onEnd();
          return;
        }

        after = frame.sequence;
        const chunk = {
          data: frame.data,
          width: frame.width,
          height: frame.height,
          timestamp: Math.round((performance.now() - started) * MICROSECONDS_PER_MILLISECOND)
        };
        for (const listener of listeners) {
          listener(chunk);
        }
      }
    } catch {
      onEnd();
    } finally {
      isReading = false;
    }
  }

  return {
    end,
    tap(listener: VideoListener) {
      if (isOver) {
        listener(null);
        return () => {};
      }

      listeners.add(listener);

      if (!isReading) {
        void read();
      }

      return () => {
        listeners.delete(listener);
      };
    }
  };
}
