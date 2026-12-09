// A debugger written in TypeScript, for a program whose protocol no Debug Adapter Protocol adapter speaks.

import type { MaybePromise } from "#src/pipeline/kinds/language/language-kind.js";
import type { DebugOutputCategory, SourceBreakpoint } from "#src/protocol/areas/execution/debug.js";

/** What a debugger tells the IDE as its program runs. */
export interface DebuggerHost {
  /** The program paused: the IDE then asks for `stack`. The reason is "breakpoint" unless said. */
  stopped(stop?: { reason?: string; threadId?: number }): void;
  /** The program runs again without the user having said so. */
  continued(): void;
  /** Text for the Debug console, as stdout unless said. */
  output(text: string, category?: DebugOutputCategory): void;
  /** The program ended. */
  terminated(exitCode?: number): void;
}

/** A name and value in the Variables view; `children` is asked only when the user opens it. */
export interface DebuggerValue {
  readonly name: string;
  readonly value: string;
  readonly type?: string;
  children?(): MaybePromise<readonly DebuggerValue[]>;
}

/** One frame of a stack, the innermost first. Lines and columns count from zero. */
export interface DebuggerFrame {
  readonly name: string;
  /** The absolute path of the frame's file; a frame without one cannot be opened. */
  readonly path?: string;
  readonly line?: number;
  readonly column?: number;
  /** The locals of the frame. */
  variables?(): MaybePromise<readonly DebuggerValue[]>;
  /** A watch or the Evaluate dialog, in this frame. */
  evaluate?(expression: string): MaybePromise<DebuggerValue | string>;
}

/** What became of one breakpoint; `false` leaves it marked as not set. */
export type DebuggerBreakpointState =
  | boolean
  | {
      readonly isVerified: boolean;
      readonly message?: string;
    };

/** The parts of a debugger; only `resume` and `stack` are required, and a missing step says it is unsupported. */
export interface Debugger {
  /** Starts or joins the program, after its breakpoints are set; resolve once it runs, not when it ends. */
  start?(args: Readonly<Record<string, unknown>>): MaybePromise<void>;
  /** Replaces the breakpoints of a file; returning nothing marks all of them as set. */
  setBreakpoints?(file: {
    path: string;
    breakpoints: readonly SourceBreakpoint[];
  }): MaybePromise<readonly DebuggerBreakpointState[] | void>;
  resume(threadId: number): MaybePromise<void>;
  pause?(threadId: number): MaybePromise<void>;
  stepOver?(threadId: number): MaybePromise<void>;
  stepInto?(threadId: number): MaybePromise<void>;
  stepOut?(threadId: number): MaybePromise<void>;
  /** The program's threads; one called "main" with id 1 when left out. */
  threads?(): MaybePromise<
    readonly {
      id: number;
      name: string;
    }[]
  >;
  stack(threadId: number): MaybePromise<readonly DebuggerFrame[]>;
  /** Ends the program and releases the connection to it. */
  stop?(): MaybePromise<void>;
}

/** Makes the debugger of one session. */
export type DebuggerFactory = (ide: DebuggerHost) => Debugger;

/**
 * A debugger of a protocol of your own, given as the `adapter` of a run configuration's `debug.start`: no Debug
 * Adapter Protocol to implement, no process and no port. Lines count from zero.
 *
 * @example
 * const myDebugger = defineDebugger(ide => ({ resume: () => runtime.resume(), stack: () => runtime.frames() }));
 * // in <name>.run.ts: debug: { filePatterns: ["*.my"], start: () => ({ adapter: myDebugger }) }
 * @see https://plugins.jetbrains.com/docs/intellij/run-configurations.html
 */
export function defineDebugger(create: DebuggerFactory) {
  return create;
}
