import { holdUntilStop } from "#src/ide/session.js";
import { SpeechSynthesisErrorCode } from "#src/web-apis/media/enums.js";

import { systemEngine } from "./engines.ts";
import type { Speech, SpeechEngine } from "./engines.ts";
import { SpeechSynthesisErrorEvent, SpeechSynthesisEvent } from "./utterance.ts";
import type { SpeechSynthesisUtterance, SpeechSynthesisVoice } from "./utterance.ts";

interface Speaking {
  readonly utterance: SpeechSynthesisUtterance;
  readonly speech: Speech;
}

type Handler = "onstart" | "onend" | "onpause" | "onresume";

function fire({
  utterance,
  type
}: {
  utterance: SpeechSynthesisUtterance;
  type: "start" | "end" | "pause" | "resume";
}) {
  const event = new SpeechSynthesisEvent({
    type,
    utterance
  });
  const handler: Handler = `on${type}`;
  utterance[handler]?.(event);
  utterance.dispatchEvent(event);
}

function fail({ utterance, error }: { utterance: SpeechSynthesisUtterance; error: SpeechSynthesisErrorCode }) {
  const event = new SpeechSynthesisErrorEvent({
    utterance,
    error
  });
  utterance.onerror?.(event);
  utterance.dispatchEvent(event);
}

/**
 * The web's `SpeechSynthesis` over the system's own voices (SAPI, `say`, Speech Dispatcher). `pause()` does nothing
 * on Linux, where Speech Dispatcher's client cannot pause.
 */
export class SpeechSynthesis extends EventTarget {
  onvoiceschanged: ((event: Event) => void) | null = null;
  private readonly engine: () => SpeechEngine;
  private readonly queue: SpeechSynthesisUtterance[] = [];
  private current: Speaking | undefined;
  private isPaused = false;
  private voiceList: SpeechSynthesisVoice[] = [];
  private isListing = false;
  private forget: (() => void) | undefined;

  constructor(engine: () => SpeechEngine = systemEngine) {
    super();
    this.engine = engine;
  }

  get speaking() {
    return this.current !== undefined;
  }

  get pending() {
    return this.queue.length > 0;
  }

  get paused() {
    return this.isPaused;
  }

  /** The installed voices: empty on the first call, as in a browser, with `voiceschanged` once they are read. */
  getVoices() {
    if (!this.isListing && this.voiceList.length === 0) {
      this.isListing = true;
      this.listVoices().catch(() => {
        this.isListing = false;
      });
    }

    return [...this.voiceList];
  }

  /** Queues an utterance. */
  speak(utterance: SpeechSynthesisUtterance) {
    this.forget ??= holdUntilStop(() => this.cancel());
    this.queue.push(utterance);
    this.next();
  }

  /** Drops the queue and stops what is being said. */
  cancel() {
    const dropped = this.queue.splice(0);
    const current = this.current;
    this.current = undefined;
    this.forget?.();
    this.forget = undefined;

    if (current) {
      current.speech.cancel();
      fail({
        utterance: current.utterance,
        error: SpeechSynthesisErrorCode.INTERRUPTED
      });
    }

    for (const utterance of dropped) {
      fail({
        utterance,
        error: SpeechSynthesisErrorCode.CANCELED
      });
    }
  }

  pause() {
    if (this.isPaused || (this.current && !this.current.speech.pause)) {
      return;
    }

    this.isPaused = true;

    if (this.current) {
      this.current.speech.pause?.();
      fire({
        utterance: this.current.utterance,
        type: "pause"
      });
    }
  }

  resume() {
    if (!this.isPaused) {
      return;
    }

    this.isPaused = false;

    if (this.current) {
      this.current.speech.resume?.();
      fire({
        utterance: this.current.utterance,
        type: "resume"
      });
      return;
    }

    this.next();
  }

  private async listVoices() {
    this.voiceList = await this.engine().voices();
    const event = new Event("voiceschanged");
    this.onvoiceschanged?.(event);
    this.dispatchEvent(event);
  }

  private next() {
    if (this.current || this.isPaused) {
      return;
    }

    const utterance = this.queue.shift();
    if (!utterance) {
      return;
    }

    const speaking = {
      utterance,
      speech: this.engine().speak(utterance)
    };
    this.current = speaking;
    this.follow(speaking).catch(() => {});
    queueMicrotask(() =>
      fire({
        utterance,
        type: "start"
      })
    );
  }

  private async follow(speaking: Speaking) {
    const { utterance, speech } = speaking;
    let failure: unknown;
    try {
      await speech.done;
    } catch (error) {
      failure = error;
    }

    // A cancelled utterance has had its event
    if (this.current !== speaking) {
      return;
    }

    this.current = undefined;

    if (failure === undefined) {
      fire({
        utterance,
        type: "end"
      });
    } else {
      const isMissing = failure instanceof Error && "code" in failure && failure.code === "ENOENT";
      fail({
        utterance,
        error: isMissing ? SpeechSynthesisErrorCode.SYNTHESIS_UNAVAILABLE : SpeechSynthesisErrorCode.SYNTHESIS_FAILED
      });
    }

    this.next();
  }
}

/**
 * The web's `speechSynthesis`.
 *
 * @example
 * speechSynthesis.speak(new SpeechSynthesisUtterance("Tests passed"));
 * speechSynthesis.cancel();
 */
export const speechSynthesis = new SpeechSynthesis();
