// The web's `IdleDetector`, on the keys and the mouse inside the IDE.

import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { RuntimeMessageType } from "#src/protocol/areas/web/runtime/runtime.js";
import { UserIdleState } from "#src/web-apis/runtime/enums.js";

/** The shortest threshold the web allows, which is also the default. */
const SHORTEST_THRESHOLD = 60_000;
const CHANGE = "change";

const thresholdSchema = z.int().min(SHORTEST_THRESHOLD);
const detectors = new Map<number, IdleDetector>();
let lastWatchId = 0;

/** What `IdleDetector.start` takes. */
export interface IdleOptions {
  /** Milliseconds without input before the user counts as idle; at least 60000. */
  threshold?: number;
  signal?: AbortSignal;
}

/**
 * The web's `IdleDetector`. Only input inside the IDE counts, from `start` on, and `screenState` stays `null`: the IDE
 * does not know whether the screen is locked.
 *
 * @example
 *   const detector = new IdleDetector();
 *   detector.addEventListener("change", () => console.error(detector.userState));
 *   await detector.start({ threshold: 120_000, signal: controller.signal });
 */
export class IdleDetector extends EventTarget {
  /** `null` until started. */
  userState: UserIdleState | null = null;
  readonly screenState = null;
  onchange: ((event: Event) => void) | null = null;
  private watchId: number | null = null;

  /**
   * The IDE asks no permission.
   *
   * @example
   *   const state = await IdleDetector.requestPermission();
   */
  static async requestPermission() {
    const state: PermissionState = "granted";
    return state;
  }

  /**
   * Starts detecting, until the signal aborts or the plugin stops.
   *
   * @example
   *   await new IdleDetector().start({ threshold: 60_000 });
   */
  async start({ threshold = SHORTEST_THRESHOLD, signal }: IdleOptions = {}) {
    signal?.throwIfAborted();

    if (this.watchId !== null) {
      throw new DOMException("The detector is already started", "InvalidStateError");
    }

    const parsed = thresholdSchema.safeParse(threshold);
    if (!parsed.success) {
      throw new TypeError(`IdleDetector.start: threshold is milliseconds, at least 60000; got ${threshold}`);
    }

    const watchId = ++lastWatchId;
    this.watchId = watchId;
    detectors.set(watchId, this);
    const stop = () => {
      detectors.delete(watchId);
      this.watchId = null;
      this.userState = null;
      ideLink().notify(RuntimeMessageType.WATCH_IDLE, {
        watchId,
        threshold: null
      });
    };
    const letGo = holdUntilStop(stop);
    signal?.addEventListener(
      "abort",
      () => {
        letGo();
        stop();
      },
      { once: true }
    );
    await ideLink().sendMessage(RuntimeMessageType.WATCH_IDLE, {
      watchId,
      threshold
    });
    this.change(UserIdleState.ACTIVE);
  }

  private change(state: UserIdleState) {
    const isSame = this.userState === state;
    const isStopped = this.watchId === null;
    if (isSame || isStopped) {
      return;
    }

    this.userState = state;
    const event = new Event(CHANGE);
    this.onchange?.(event);
    this.dispatchEvent(event);
  }

  /** Hands a report of the IDE to the detector it is for. */
  static report({ watchId, state }: { watchId: number; state: UserIdleState }) {
    detectors.get(watchId)?.change(state);
  }
}
