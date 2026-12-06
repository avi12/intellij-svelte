import { holdUntilStop } from "#src/ide/session.js";
import { MediaStreamTrackKind, MediaStreamTrackState } from "#src/web-apis/media/enums.js";
import type { DisplayCaptureSurfaceType } from "#src/web-apis/media/enums.js";

import { createVideoPump } from "./video-frames.ts";
import type { FrameReader, VideoListener, VideoPump } from "./video-frames.ts";

/** One chunk of a microphone: mono 16-bit little-endian PCM and how loud it was, 0 to 1. */
export interface AudioChunk {
  readonly pcm: Uint8Array<ArrayBuffer>;
  readonly level: number;
  readonly sampleRate: number;
  /** Microseconds of audio the track delivered before this chunk. */
  readonly timestamp: number;
}

/** `MediaStreamTrack.getSettings()`: the members this host knows. */
export interface MediaTrackSettings {
  readonly deviceId?: string;
  readonly sampleRate?: number;
  readonly channelCount?: number;
  readonly sampleSize?: number;
  readonly width?: number;
  readonly height?: number;
  readonly displaySurface?: DisplayCaptureSurfaceType;
}

interface TrackInit {
  readonly kind: MediaStreamTrackKind;
  readonly label: string;
  readonly settings: MediaTrackSettings;
  /** Frees what the host holds for the track. */
  release(): void;
  /** Where a video track's pictures come from. */
  readonly frames?: FrameReader;
}

/** What the rest of the library reaches of a track and a plugin does not. */
interface TrackInternals {
  readonly listeners: Set<(chunk: AudioChunk | null) => void>;
  readonly pump: VideoPump | undefined;
  end(): void;
}

const internals = new WeakMap<MediaStreamTrack, TrackInternals>();

/**
 * The web's `MediaStreamTrack`: a microphone, or a shared screen or window. `stop()` releases it; `ended` fires only
 * when it ended on its own (the device went away).
 *
 * @example
 * const [track] = stream.getAudioTracks();
 * track?.addEventListener("ended", () => notify("The microphone went away"));
 * track?.stop();
 */
export class MediaStreamTrack extends EventTarget {
  readonly id = crypto.randomUUID();
  readonly kind: MediaStreamTrackKind;
  readonly label: string;
  /** A disabled audio track delivers silence. */
  enabled = true;
  readonly muted = false;
  onended: ((event: Event) => void) | null = null;
  private readonly settings: MediaTrackSettings;
  private state: MediaStreamTrackState = MediaStreamTrackState.LIVE;
  private readonly finish: (isOwnStop: boolean) => void;

  constructor({ kind, label, settings, release, frames }: TrackInit) {
    super();
    this.kind = kind;
    this.label = label;
    this.settings = settings;
    const listeners: TrackInternals["listeners"] = new Set();
    const forget = holdUntilStop(() => this.stop());
    const pump =
      frames &&
      createVideoPump({
        reader: frames,
        onEnd: () => this.finish(false)
      });
    this.finish = isOwnStop => {
      if (this.state === MediaStreamTrackState.ENDED) {
        return;
      }

      this.state = MediaStreamTrackState.ENDED;
      forget();

      if (isOwnStop) {
        release();
      }

      for (const listener of listeners) {
        listener(null);
      }

      listeners.clear();
      pump?.end();

      if (!isOwnStop) {
        const event = new Event("ended");
        this.onended?.(event);
        this.dispatchEvent(event);
      }
    };

    internals.set(this, {
      listeners,
      pump,
      end: () => this.finish(false)
    });
  }

  get readyState() {
    return this.state;
  }

  /** What the track captures with. */
  getSettings() {
    return { ...this.settings };
  }

  /** Releases the microphone or the shared source. */
  stop() {
    this.finish(true);
  }
}

/** Hears a track's audio, and `null` once it ended; returns what stops listening. */
export function tapAudio({ track, listener }: { track: MediaStreamTrack; listener(chunk: AudioChunk | null): void }) {
  const listeners = internals.get(track)?.listeners;
  const isOver = !listeners || track.readyState === MediaStreamTrackState.ENDED;
  if (isOver || !listeners) {
    listener(null);
    return () => {};
  }

  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Hears a video track's pictures, and `null` once it ended; returns what stops listening. */
export function tapVideo({ track, listener }: { track: MediaStreamTrack; listener: VideoListener }) {
  const pump = internals.get(track)?.pump;
  if (!pump) {
    listener(null);
    return () => {};
  }

  return pump.tap(listener);
}

/** Whether a track's pictures can be read with {@link tapVideo}. */
export function hasVideoFrames(track: MediaStreamTrack) {
  return internals.get(track)?.pump !== undefined;
}

/** Hands a captured chunk to whoever listens to the track. */
export function pushAudio({ track, chunk }: { track: MediaStreamTrack; chunk: AudioChunk }) {
  const heard = track.enabled
    ? chunk
    : {
        ...chunk,
        pcm: new Uint8Array(chunk.pcm.length),
        level: 0
      };
  for (const listener of internals.get(track)?.listeners ?? []) {
    listener(heard);
  }
}

/** Ends a track from the host's side, which fires `ended`. */
export function endTrack(track: MediaStreamTrack) {
  internals.get(track)?.end();
}

/**
 * The web's `MediaStream`: a set of tracks.
 *
 * @example
 * const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
 * for (const track of stream.getTracks()) track.stop();
 */
export class MediaStream extends EventTarget {
  readonly id = crypto.randomUUID();
  private readonly tracks: Set<MediaStreamTrack>;

  constructor(tracks: MediaStream | readonly MediaStreamTrack[] = []) {
    super();
    this.tracks = new Set(tracks instanceof MediaStream ? tracks.getTracks() : tracks);
  }

  get active() {
    return this.getTracks().some(track => track.readyState === MediaStreamTrackState.LIVE);
  }

  getTracks() {
    return [...this.tracks];
  }

  getAudioTracks() {
    return this.getTracks().filter(track => track.kind === MediaStreamTrackKind.AUDIO);
  }

  getVideoTracks() {
    return this.getTracks().filter(track => track.kind === MediaStreamTrackKind.VIDEO);
  }

  getTrackById(id: string) {
    return this.getTracks().find(track => track.id === id) ?? null;
  }

  addTrack(track: MediaStreamTrack) {
    this.tracks.add(track);
  }

  removeTrack(track: MediaStreamTrack) {
    this.tracks.delete(track);
  }
}
