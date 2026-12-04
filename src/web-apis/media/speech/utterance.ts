import type { SpeechSynthesisErrorCode } from "#src/web-apis/media/enums.js";

/** The web's `SpeechSynthesisVoice`: a voice the system has installed. */
export interface SpeechSynthesisVoice {
  readonly voiceURI: string;
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
  readonly default: boolean;
}

/** The web's `SpeechSynthesisEvent`. */
export class SpeechSynthesisEvent extends Event {
  readonly utterance: SpeechSynthesisUtterance;

  constructor({ type, utterance }: { type: string; utterance: SpeechSynthesisUtterance }) {
    super(type);
    this.utterance = utterance;
  }
}

/** The web's `SpeechSynthesisErrorEvent`. */
export class SpeechSynthesisErrorEvent extends SpeechSynthesisEvent {
  readonly error: SpeechSynthesisErrorCode;

  constructor({ utterance, error }: { utterance: SpeechSynthesisUtterance; error: SpeechSynthesisErrorCode }) {
    super({
      type: "error",
      utterance
    });
    this.error = error;
  }
}

/**
 * The web's `SpeechSynthesisUtterance`: what to say and how. There are no `boundary` or `mark` events.
 *
 * @example
 * const utterance = new SpeechSynthesisUtterance("Build finished");
 * utterance.rate = 1.2;
 * speechSynthesis.speak(utterance);
 */
export class SpeechSynthesisUtterance extends EventTarget {
  text: string;
  lang = "";
  voice: SpeechSynthesisVoice | null = null;
  /** 0 to 1. */
  volume = 1;
  /** 0.1 to 10, 1 is normal. */
  rate = 1;
  /** 0 to 2, 1 is normal; macOS does not change pitch. */
  pitch = 1;
  onstart: ((event: SpeechSynthesisEvent) => void) | null = null;
  onend: ((event: SpeechSynthesisEvent) => void) | null = null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
  onpause: ((event: SpeechSynthesisEvent) => void) | null = null;
  onresume: ((event: SpeechSynthesisEvent) => void) | null = null;

  constructor(text = "") {
    super();
    this.text = text;
  }
}
