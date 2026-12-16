import { IdeNotConnectedError } from "#src/ide/connection.js";
import { isHandingOverRun } from "#src/ide/session.js";

import { AudioOutput } from "./audio-output.ts";
import type { PcmFormat } from "./audio-output.ts";

const BYTES_PER_SAMPLE = 2;
const MILLISECONDS_PER_SECOND = 1000;
const POLL_INTERVAL_MS = 40;
/** Each write to the speakers holds this much sound. */
const CHUNK_SECONDS = 0.2;
/** How far ahead of what is heard the player keeps the speakers fed, so a seek or a pause stays cheap. */
const AHEAD_SECONDS = 2;

/** A clip to play: 16-bit little-endian PCM, the channels interleaved. */
export interface AudioClip extends PcmFormat {
  readonly pcm: Uint8Array;
}

/** What `new AudioPlayer` takes. */
export interface AudioPlayerOptions {
  /** How often the player asks the host how far the speakers have got, 40 ms by default. */
  readonly pollIntervalMs?: number;
}

/**
 * Plays one clip through the host's speakers with the surface of an `HTMLAudioElement`: `play()`, `pause()`,
 * `currentTime` (assign it to seek), `duration`, `paused`, `ended`, and the events `play`, `pause`, `ended` and
 * `timeupdate`. Code written for a browser's audio element, such as a karaoke highlight that follows
 * `currentTime`, runs on it unchanged. After `ended`, `paused` is true, and `play()` starts the clip again.
 *
 * @example
 * const player = new AudioPlayer();
 * await player.load({ pcm, sampleRate: 24_000, channels: 1 });
 * player.addEventListener("timeupdate", () => highlight(player.currentTime));
 * await player.play();
 */
export class AudioPlayer extends EventTarget {
  private readonly pollIntervalMs: number;
  private output: AudioOutput | undefined;
  private clip: AudioClip | undefined;
  private sink = "";
  private isPaused = true;
  private isEnded = false;
  private isPolling = false;
  private timer: ReturnType<typeof setInterval> | undefined;
  // Which seek or pause a poll started under: an answer from an older one is dropped
  private epoch = 0;
  // The clip's frame the speakers restarted from, and how many they have played since (the host's count)
  private baseFrame = 0;
  private playedFrames = 0;
  private polledAt = 0;
  // The next frame of the clip to hand to the speakers
  private cursor = 0;
  private frozenFrame = 0;
  // Closed while a run was handed over as it played: it plays to its end, then closes
  private isClosingAtEnd = false;

  constructor({ pollIntervalMs = POLL_INTERVAL_MS }: AudioPlayerOptions = {}) {
    super();
    this.pollIntervalMs = pollIntervalMs;
  }

  /** The speaker playback goes to, as `HTMLMediaElement.sinkId`: empty for the default one. */
  get sinkId() {
    return this.sink;
  }

  /**
   * The web's `setSinkId`: moves playback to a speaker from `enumerateDevices()` or `selectAudioOutput()`, keeping
   * the position. It rejects when that speaker cannot play the clip.
   *
   * @example
   * const speaker = await navigator.mediaDevices.selectAudioOutput();
   * await player.setSinkId(speaker.deviceId);
   */
  async setSinkId(deviceId: string) {
    if (deviceId === this.sink) {
      return;
    }

    const { clip } = this;
    if (!clip) {
      this.sink = deviceId;
      return;
    }

    const output = await AudioOutput.open({
      sampleRate: clip.sampleRate,
      channels: clip.channels,
      deviceId
    });
    const frame = this.currentFrame();
    this.sink = deviceId;
    this.output?.close();
    this.output = output;

    if (this.isPaused) {
      output.pause();
    }

    this.seek(frame);
  }

  /** How long the clip is, in seconds; 0 before a clip is loaded. */
  get duration() {
    return this.clip ? this.totalFrames / this.clip.sampleRate : 0;
  }

  /** Whether the clip is not playing: before `play()`, after `pause()` and once it ended. */
  get paused() {
    return this.isPaused;
  }

  /** Whether the clip played to its end. */
  get ended() {
    return this.isEnded;
  }

  /** Where playback is, in seconds. Assigning it moves playback there. */
  get currentTime() {
    return this.clip ? this.currentFrame() / this.clip.sampleRate : 0;
  }

  set currentTime(seconds: number) {
    if (!this.clip) {
      return;
    }

    this.seek(Math.round(seconds * this.clip.sampleRate));
  }

  /** Replaces the clip, paused at its start. It rejects when the host has no speakers for the clip's format. */
  async load(clip: AudioClip) {
    this.stopTimer();
    this.epoch += 1;
    const { sampleRate, channels } = clip;
    const isSameFormat = this.output?.format.sampleRate === sampleRate && this.output.format.channels === channels;
    if (isSameFormat) {
      this.output?.flush();
    } else {
      this.output?.close();
      this.output = undefined;
      this.output = await AudioOutput.open({
        sampleRate,
        channels,
        deviceId: this.sink
      });
    }

    this.clip = clip;
    this.isPaused = true;
    this.isEnded = false;
    this.baseFrame = 0;
    this.playedFrames = 0;
    this.cursor = 0;
    this.frozenFrame = 0;
  }

  /** Plays from where it is; after the end, from the start. It resolves once playback has been asked for. */
  async play() {
    if (!this.clip || !this.output) {
      return;
    }

    if (this.isEnded) {
      this.seek(0);
    }

    if (!this.isPaused) {
      return;
    }

    this.isPaused = false;
    this.polledAt = Date.now();
    this.output.resume();
    this.feed();
    this.startTimer();
    this.dispatchEvent(new Event("play"));
    await Promise.resolve();
  }

  /** Holds playback where it is. */
  pause() {
    if (this.isPaused) {
      return;
    }

    this.frozenFrame = this.currentFrame();
    this.isPaused = true;
    this.epoch += 1;
    this.stopTimer();
    this.output?.pause();
    this.dispatchEvent(new Event("pause"));
  }

  /** Stops, releases the speakers and forgets the clip. Under `dev`, a clip that plays as its run is replaced plays on to its end first. */
  close() {
    const isPlaying = !this.isPaused && !this.isEnded;
    const isFinishingFirst = isPlaying && isHandingOverRun();
    if (isFinishingFirst) {
      this.isClosingAtEnd = true;
      return;
    }

    this.isClosingAtEnd = false;
    this.stopTimer();
    this.epoch += 1;
    this.output?.close();
    this.output = undefined;
    this.clip = undefined;
    this.isPaused = true;
  }

  private get totalFrames() {
    return this.clip ? Math.floor(this.clip.pcm.length / (this.clip.channels * BYTES_PER_SAMPLE)) : 0;
  }

  private currentFrame() {
    if (!this.clip || this.isPaused) {
      return this.frozenFrame;
    }

    const elapsed = ((Date.now() - this.polledAt) / MILLISECONDS_PER_SECOND) * this.clip.sampleRate;
    return Math.min(this.cursor, this.totalFrames, Math.round(this.baseFrame + this.playedFrames + elapsed));
  }

  private seek(frame: number) {
    const target = Math.min(this.totalFrames, Math.max(0, frame));
    this.epoch += 1;
    this.output?.flush();
    this.baseFrame = target;
    this.playedFrames = 0;
    this.cursor = target;
    this.frozenFrame = target;
    this.polledAt = Date.now();
    this.isEnded = false;

    const isPlaying = !this.isPaused;
    if (isPlaying) {
      this.feed();
    }

    this.dispatchEvent(new Event("timeupdate"));
  }

  /** Writes what the speakers will need next, up to `AHEAD_SECONDS` beyond what has been played. */
  private feed() {
    const { clip, output } = this;
    if (!clip || !output) {
      return;
    }

    const frameBytes = clip.channels * BYTES_PER_SAMPLE;
    const chunkFrames = Math.round(CHUNK_SECONDS * clip.sampleRate);
    const limit = this.baseFrame + this.playedFrames + Math.round(AHEAD_SECONDS * clip.sampleRate);
    while (this.cursor < this.totalFrames && this.cursor < limit) {
      const end = Math.min(this.totalFrames, this.cursor + chunkFrames);
      output.write(clip.pcm.subarray(this.cursor * frameBytes, end * frameBytes));
      this.cursor = end;
    }
  }

  private startTimer() {
    this.stopTimer();
    this.timer = setInterval(() => this.poll().catch(() => undefined), this.pollIntervalMs);
  }

  private stopTimer() {
    clearInterval(this.timer);
    this.timer = undefined;
    this.isPolling = false;
  }

  private async poll() {
    const { output } = this;
    if (!output || this.isPolling) {
      return;
    }

    this.isPolling = true;
    const epoch = this.epoch;
    try {
      const { playedFrames } = await output.status();
      if (epoch !== this.epoch) {
        return;
      }

      this.playedFrames = playedFrames;
      this.polledAt = Date.now();
      this.feed();
      this.dispatchEvent(new Event("timeupdate"));

      const isAtEnd = this.baseFrame + playedFrames >= this.totalFrames;
      if (isAtEnd) {
        this.finish();
      }
    } catch (error) {
      // Between two runs under `dev` the IDE is reached again a moment later: the clip plays on
      if (error instanceof IdeNotConnectedError) {
        return;
      }

      // The line went away (the host closed it): nothing is left to poll
      this.stopTimer();
    } finally {
      this.isPolling = false;
    }
  }

  private finish() {
    this.stopTimer();
    this.frozenFrame = this.totalFrames;
    this.isPaused = true;
    this.isEnded = true;
    this.dispatchEvent(new Event("ended"));

    if (this.isClosingAtEnd) {
      this.close();
    }
  }
}
