import { hasVideoFrames, tapAudio } from "#src/web-apis/media/capture/stream.js";
import type { AudioChunk, MediaStream } from "#src/web-apis/media/capture/stream.js";
import { videoSource } from "#src/web-apis/media/capture/video-source.js";
import { RecorderMimeType, RecordingState } from "#src/web-apis/media/enums.js";
import { mediaError, MediaErrorName } from "#src/web-apis/media/errors.js";

import { recordVideo } from "./video-recording.ts";
import type { VideoRecording } from "./video-recording.ts";
import { wavHeader } from "./wav.ts";

const DEFAULT_FRAMES_PER_SECOND = 15;

/** The web's `BlobEvent`: what `dataavailable` carries. */
export class BlobEvent extends Event {
  readonly data: Blob;

  constructor(data: Blob) {
    super("dataavailable");
    this.data = data;
  }
}

/** What `new MediaRecorder` takes besides the stream. */
export interface MediaRecorderOptions {
  /** `audio/wav` by default; `video/x-msvideo` records the stream's camera instead. */
  readonly mimeType?: RecorderMimeType;
  /** Not in a browser: the most pictures a second a video recording keeps, 15 by default. */
  readonly framesPerSecond?: number;
}

/**
 * The web's `MediaRecorder` for audio, writing WAV or bare PCM: `dataavailable` gives a `Blob` every `timeslice`
 * milliseconds, or once at `stop()`. With a timeslice, the blobs joined in order are one file. A stream with a camera
 * track (see `intellij-svelte/web-apis/devices`) is recorded as a Motion JPEG AVI with `video/x-msvideo`: the file is
 * delivered once, at `stop()`, without sound, and a screen share cannot be recorded.
 *
 * @example
 * const recorder = new MediaRecorder(stream);
 * recorder.ondataavailable = ({ data }) => save(data);
 * recorder.start();
 */
export class MediaRecorder extends EventTarget {
  static isTypeSupported(type: string) {
    return Object.values<string>(RecorderMimeType).includes(type);
  }

  readonly stream: MediaStream;
  readonly mimeType: RecorderMimeType;
  onstart: ((event: Event) => void) | null = null;
  onstop: ((event: Event) => void) | null = null;
  onpause: ((event: Event) => void) | null = null;
  onresume: ((event: Event) => void) | null = null;
  ondataavailable: ((event: BlobEvent) => void) | null = null;
  private current: RecordingState = RecordingState.INACTIVE;
  private chunks: Uint8Array<ArrayBuffer>[] = [];
  private sampleRate = 0;
  private hasHeader = false;
  private isStreaming = false;
  private untap: (() => void) | undefined;
  private video: VideoRecording | undefined;
  private readonly framesPerSecond: number;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    stream: MediaStream,
    { mimeType = RecorderMimeType.WAV, framesPerSecond = DEFAULT_FRAMES_PER_SECOND }: MediaRecorderOptions = {}
  ) {
    super();

    if (!MediaRecorder.isTypeSupported(mimeType)) {
      throw mediaError({
        name: MediaErrorName.NOT_SUPPORTED,
        message: `MediaRecorder writes ${Object.values(RecorderMimeType).join(" or ")}, not '${mimeType}'`
      });
    }

    this.stream = stream;
    this.mimeType = mimeType;
    this.framesPerSecond = framesPerSecond;
  }

  get state() {
    return this.current;
  }

  start(timeslice?: number) {
    this.expect(RecordingState.INACTIVE);

    if (this.mimeType === RecorderMimeType.AVI) {
      this.startVideo();
      return;
    }

    const [track] = this.stream.getAudioTracks();
    if (!track) {
      throw mediaError({
        name: MediaErrorName.NOT_SUPPORTED,
        message: "MediaRecorder records audio only: the stream has no audio track"
      });
    }

    this.current = RecordingState.RECORDING;
    this.chunks = [];
    this.hasHeader = false;
    this.isStreaming = timeslice !== undefined;
    this.sampleRate = track.getSettings().sampleRate ?? 0;
    this.emit("start", this.onstart);
    this.untap = tapAudio({
      track,
      listener: chunk => this.hear(chunk)
    });

    if (timeslice !== undefined) {
      this.timer = setInterval(() => this.flush(), timeslice);
    }
  }

  pause() {
    if (this.current === RecordingState.RECORDING) {
      this.video?.pause();
      this.current = RecordingState.PAUSED;
      this.emit("pause", this.onpause);
    }
  }

  resume() {
    if (this.current === RecordingState.PAUSED) {
      this.video?.resume();
      this.current = RecordingState.RECORDING;
      this.emit("resume", this.onresume);
    }
  }

  /** Gives what was recorded since the last `dataavailable`; a video recording gives its file only at `stop()`. */
  requestData() {
    const isFlushable = this.current !== RecordingState.INACTIVE && !this.video;
    if (isFlushable) {
      this.flush();
    }
  }

  stop() {
    if (this.current === RecordingState.INACTIVE) {
      return;
    }

    this.current = RecordingState.INACTIVE;
    clearInterval(this.timer);
    this.untap?.();

    if (this.video) {
      void this.finishVideo(this.video);
      this.video = undefined;
      return;
    }

    this.flush();
    this.emit("stop", this.onstop);
  }

  private startVideo() {
    const [track] = this.stream.getVideoTracks();
    const source = videoSource();
    if (!track || !hasVideoFrames(track) || !source) {
      throw mediaError({
        name: MediaErrorName.NOT_SUPPORTED,
        message: "A video recording needs a camera track from getUserMedia, after enableCameras()"
      });
    }

    this.current = RecordingState.RECORDING;
    this.emit("start", this.onstart);
    this.video = recordVideo({
      track,
      source,
      framesPerSecond: this.framesPerSecond,
      onEnded: () => this.stop()
    });
  }

  private async finishVideo(video: VideoRecording) {
    try {
      const file = new Blob(await video.finish(), { type: this.mimeType });
      const event = new BlobEvent(file);
      this.ondataavailable?.(event);
      this.dispatchEvent(event);
    } catch (error) {
      const failure = new ErrorEvent("error", { error });
      this.dispatchEvent(failure);
    }

    this.emit("stop", this.onstop);
  }

  private expect(state: RecordingState) {
    if (this.current !== state) {
      throw mediaError({
        name: MediaErrorName.INVALID_STATE,
        message: `The recorder is ${this.current}`
      });
    }
  }

  private hear(chunk: AudioChunk | null) {
    if (!chunk) {
      this.stop();
      return;
    }

    if (this.current === RecordingState.RECORDING) {
      this.chunks.push(chunk.pcm);
    }
  }

  private flush() {
    const parts = this.chunks;
    this.chunks = [];
    const isHeaderDue = this.mimeType === RecorderMimeType.WAV && !this.hasHeader;
    if (isHeaderDue) {
      this.hasHeader = true;
      // A header written before the end cannot know the length
      const isOpenEnded = this.isStreaming && this.current !== RecordingState.INACTIVE;
      const byteLength = parts.reduce((sum, part) => sum + part.length, 0);
      parts.unshift(
        wavHeader({
          sampleRate: this.sampleRate,
          ...(!isOpenEnded &&
            !this.isStreaming && {
              byteLength
            })
        })
      );
    }

    const event = new BlobEvent(new Blob(parts, { type: this.mimeType }));
    // As in a browser, events arrive after the call that caused them returns
    queueMicrotask(() => {
      this.ondataavailable?.(event);
      this.dispatchEvent(event);
    });
  }

  private emit(type: string, handler: ((event: Event) => void) | null) {
    queueMicrotask(() => {
      const event = new Event(type);
      handler?.(event);
      this.dispatchEvent(event);
    });
  }
}
