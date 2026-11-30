// How the generated class waits for Node, per method: the policies of
// `docs/universal-plan.md` layer 4 and the numbers they use.

/** What a generated method does when the platform calls it. */
export const Wait = {
  /** Returns at once; Node gets an event. For `void` methods. */
  NOTIFY: "notify",
  /** A `suspend` method: suspends until Node answers. */
  SUSPEND: "suspend",
  /** Waits for Node while checking the progress is not cancelled; on the UI thread it is bounded like the next one. */
  WAIT_CANCELLABLE: "wait-cancellable",
  /** Waits only as long as the UI thread can afford, then answers with the default. */
  WAIT_EDT_BOUNDED: "wait-edt-bounded",
  /** Answers from the last answer of Node, and asks again in the background. */
  CACHED: "cached",
  /** Answered at build time from a value in the extension file. */
  CONSTANT: "constant",
  /** Cannot be answered from TypeScript: the build says what to use instead. */
  UNSUPPORTED: "unsupported"
} as const;

/** One of `Wait`'s values. */
export type Wait = (typeof Wait)[keyof typeof Wait];

/** The waits that need a number of milliseconds, and the default of each. */
export const DEFAULT_TIMEOUT_MS = {
  [Wait.WAIT_CANCELLABLE]: 5000,
  [Wait.WAIT_EDT_BOUNDED]: 50
} as const;

/** What the policy table says about one method; `defaultAnswer` is Kotlin source. */
export interface CuratedPolicy {
  readonly wait: Wait;
  readonly timeoutMs?: number;
  readonly defaultAnswer?: string;
}

/** What an extension's `waits` option may say about one method. */
export interface WaitOverride {
  readonly wait?: typeof Wait.WAIT_CANCELLABLE | typeof Wait.WAIT_EDT_BOUNDED | typeof Wait.CACHED | undefined;
  readonly timeoutMs?: number | undefined;
}

/** The policy a method ends up with. */
export interface MethodPolicy {
  readonly wait: Wait;
  readonly timeoutMs: number;
  /** Kotlin source; absent for a method that needs none (`notify`, `suspend` of `Unit`, a constant). */
  readonly defaultAnswer: string | undefined;
}
