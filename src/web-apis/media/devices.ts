import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { MediaSourceKind } from "#src/protocol/areas/web/runtime/media.js";
import type { MediaDevice } from "#src/protocol/areas/web/runtime/media.js";
import { MediaMessageType } from "#src/protocol/areas/web/runtime/media.js";

import { openDisplayTrack } from "./capture/display.ts";
import { openMicrophone } from "./capture/microphone.ts";
import { MediaStream } from "./capture/stream.ts";
import { videoSource } from "./capture/video-source.ts";
import { MediaDeviceKind } from "./enums.ts";
import { mediaError, MediaErrorName } from "./errors.ts";

const DEFAULT_SAMPLE_RATE = 16_000;
const POLL_INTERVAL_MS = 2000;
const CHANGE_EVENT = "devicechange";
const OUTPUT_CHOOSER_TITLE = "Choose a Speaker";

/** A constraint as the web writes it: a value, or what is preferred (`ideal`) or required (`exact`). */
export type Constraint<Value> =
  | Value
  | {
      readonly exact?: Value;
      readonly ideal?: Value;
    };

/** The audio constraints this host honours. */
export interface MediaTrackConstraints {
  readonly deviceId?: Constraint<string>;
  /** Frames per second, 16 000 by default (what speech engines take). */
  readonly sampleRate?: Constraint<number>;
}

/** The video constraints this host honours. */
export interface VideoTrackConstraints {
  readonly deviceId?: Constraint<string>;
  /** Pixels across; the camera gives the nearest size it has. */
  readonly width?: Constraint<number>;
  /** Pixels down. */
  readonly height?: Constraint<number>;
}

/**
 * What `getUserMedia` takes. `video` needs the camera support of `intellij-svelte/web-apis/devices`, which the user is
 * asked to allow; on a platform without it, `getUserMedia` rejects with `NotSupportedError`. Without the import, use
 * `<WebView allow="camera">` and call `getUserMedia({ video: true })` in the page.
 */
export interface MediaStreamConstraints {
  readonly audio?: true | MediaTrackConstraints;
  readonly video?: true | VideoTrackConstraints;
}

/** What `getDisplayMedia` takes. System audio cannot be captured. */
export interface DisplayMediaStreamOptions {
  readonly video?: true;
  readonly audio?: false;
}

function preferred<Value>(constraint: Constraint<Value> | undefined) {
  if (typeof constraint === "object" && constraint !== null) {
    const exact = "exact" in constraint ? constraint.exact : undefined;
    const ideal = "ideal" in constraint ? constraint.ideal : undefined;
    return {
      value: exact ?? ideal,
      isRequired: exact !== undefined
    };
  }

  return {
    value: constraint,
    isRequired: false
  };
}

/**
 * The web's `MediaDeviceInfo`.
 *
 * @example
 * const [first] = await navigator.mediaDevices.enumerateDevices();
 * console.log(first?.kind, first?.label);
 */
export class MediaDeviceInfo {
  readonly deviceId: string;
  readonly kind: MediaDeviceKind;
  readonly label: string;
  readonly groupId: string;

  constructor({ id, kind, label }: MediaDevice) {
    this.deviceId = id;
    this.kind = kind;
    this.label = label;
    this.groupId = label;
  }

  toJSON() {
    return {
      deviceId: this.deviceId,
      kind: this.kind,
      label: this.label,
      groupId: this.groupId
    };
  }
}

function cameras() {
  return (videoSource()?.list() ?? []).map(({ id, label }) => ({
    id,
    label,
    kind: MediaDeviceKind.VIDEO_INPUT
  }));
}

async function openCamera(video: VideoTrackConstraints) {
  const source = videoSource();
  if (!source) {
    throw mediaError({
      name: MediaErrorName.NOT_SUPPORTED,
      message:
        'No camera support: call enableCameras() from "intellij-svelte/web-apis/devices", or use <WebView allow="camera"> and call getUserMedia in the page'
    });
  }

  const device = preferred(video.deviceId);
  return source.open({
    deviceId: device.value,
    isDeviceRequired: device.isRequired,
    width: preferred(video.width).value,
    height: preferred(video.height).value
  });
}

function listDevices() {
  return ideLink().sendMessage(MediaMessageType.LIST_MEDIA_DEVICES);
}

/**
 * The web's `MediaDevices`: the microphones and speakers of the machine the IDE runs on, its cameras (after
 * `enableCameras()` of the devices module), and screen sharing.
 * `devicechange` is found by polling, only while something listens.
 */
class MediaDevices extends EventTarget {
  private handler: ((event: Event) => void) | null = null;
  private readonly listeners = new Set<unknown>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private known: string | undefined;
  private forget: (() => void) | undefined;

  get ondevicechange() {
    return this.handler;
  }

  set ondevicechange(handler: ((event: Event) => void) | null) {
    this.handler = handler;
    this.watch();
  }

  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>) {
    super.addEventListener(...args);
    const [type, listener] = args;
    const isWatched = type === CHANGE_EVENT && listener !== null;
    if (isWatched) {
      this.listeners.add(listener);
      this.watch();
    }
  }

  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>) {
    super.removeEventListener(...args);
    const [type, listener] = args;
    if (type === CHANGE_EVENT) {
      this.listeners.delete(listener);
      this.watch();
    }
  }

  async enumerateDevices() {
    const devices = await listDevices();
    return [...devices, ...cameras()].map(device => new MediaDeviceInfo(device));
  }

  getSupportedConstraints() {
    return {
      deviceId: true,
      sampleRate: true,
      width: true,
      height: true
    } as const;
  }

  /** A microphone and a camera as a stream of an audio track and a video track. */
  async getUserMedia(constraints: MediaStreamConstraints) {
    const { audio, video } = constraints;
    if (!audio && !video) {
      throw new TypeError("getUserMedia needs { audio: true } or { video: true }, or constraints for one");
    }

    const tracks = [];
    try {
      if (audio) {
        tracks.push(await this.openAudio(audio === true ? {} : audio));
      }

      if (video) {
        tracks.push(await openCamera(video === true ? {} : video));
      }
    } catch (error) {
      for (const track of tracks) {
        track.stop();
      }

      throw error;
    }

    return new MediaStream(tracks);
  }

  private async openAudio(audio: MediaTrackConstraints) {
    const wanted = preferred(audio.deviceId);
    const devices = await listDevices();
    const inputs = devices.filter(device => device.kind === MediaDeviceKind.AUDIO_INPUT);
    const chosen = inputs.find(device => device.id === wanted.value);
    if (wanted.isRequired && !chosen) {
      throw mediaError({
        name: MediaErrorName.OVERCONSTRAINED,
        message: `No microphone has the id '${wanted.value}'`
      });
    }

    return openMicrophone({
      deviceId: chosen?.id ?? null,
      label: chosen?.label ?? "Default microphone",
      sampleRate: preferred(audio.sampleRate).value ?? DEFAULT_SAMPLE_RATE
    });
  }

  /** A screen or an IDE window the user picks, as a stream of one video track; read it with `ImageCapture`. */
  async getDisplayMedia(_options: DisplayMediaStreamOptions = {}) {
    return new MediaStream([await openDisplayTrack()]);
  }

  /** Asks the user for a speaker, to give to `AudioPlayer.setSinkId`. */
  async selectAudioOutput() {
    const source = await ideLink().sendMessage(MediaMessageType.CHOOSE_MEDIA_SOURCE, {
      kind: MediaSourceKind.AUDIO_OUTPUT,
      title: OUTPUT_CHOOSER_TITLE
    });
    if (!source) {
      throw mediaError({
        name: MediaErrorName.NOT_ALLOWED,
        message: "The user did not choose a speaker"
      });
    }

    return new MediaDeviceInfo({
      id: source.id,
      label: source.label,
      kind: MediaDeviceKind.AUDIO_OUTPUT
    });
  }

  private watch() {
    const isWanted = this.handler !== null || this.listeners.size > 0;
    if (!isWanted) {
      this.stopWatching();
      return;
    }

    if (this.timer) {
      return;
    }

    this.timer = setInterval(() => this.check().catch(() => {}), POLL_INTERVAL_MS);
    this.timer.unref();
    this.forget = holdUntilStop(() => {
      this.handler = null;
      this.listeners.clear();
      this.stopWatching();
    });
    this.check().catch(() => {});
  }

  private stopWatching() {
    clearInterval(this.timer);
    this.forget?.();
    this.timer = undefined;
    this.known = undefined;
  }

  private async check() {
    const now = JSON.stringify(await listDevices());
    const isChanged = this.known !== undefined && this.known !== now;
    this.known = this.timer ? now : undefined;

    if (isChanged) {
      const event = new Event(CHANGE_EVENT);
      this.handler?.(event);
      this.dispatchEvent(event);
    }
  }
}

/**
 * The web's `navigator.mediaDevices`.
 *
 * @example
 * const stream = await mediaDevices.getUserMedia({ audio: true });
 * const devices = await mediaDevices.enumerateDevices();
 * mediaDevices.addEventListener("devicechange", refresh);
 */
export const mediaDevices = new MediaDevices();
