import type { ThreadDirective, TopicScope } from "#src/protocol/areas/platform/bridge.js";

export type { ThreadDirective } from "#src/protocol/areas/platform/bridge.js";

/**
 * A Java object that stays in the IDE: a value of this type is a handle, and its methods are calls that answer
 * with a promise. The class name is only for the type checker.
 */
export interface JavaObject<ClassName extends string = string> {
  readonly $class?: ClassName;
}

/** A listener topic of the IDE's message bus; `Events` is what a listener of it may implement. */
export interface Topic<Events> {
  readonly topicClass: string;
  readonly topicField: string;
  /** The listener interface the topic delivers to; the IDE's `Topic` object does not tell it to plugins. */
  readonly listenerClass: string;
  readonly scope: (typeof TopicScope)[keyof typeof TopicScope];
  readonly $events?: Events;
}

/** The options every call takes. */
export interface CallOptions {
  /** The thread the call runs on; the platform's annotations decide when left out, else a background thread. */
  readonly thread?: ThreadDirective;
  /** Cancels the call: a call not yet started does not start, a blocked background call is interrupted. */
  readonly signal?: AbortSignal;
}

/** One call, for `bridge.call` and `bridge.batch`: what to call and with what, when the exact descriptor matters. */
export type CallSpec = CallOptions & {
  readonly args?: readonly unknown[];
  /** The JVM descriptor, like `(Ljava/lang/String;I)V`, when name and arity leave two overloads to choose from. */
  readonly descriptor?: string;
} & (
    | {
        readonly kind: "root";
        readonly member: "project" | "application";
      }
    | {
        readonly kind: "static";
        readonly class: string;
        readonly member: string;
      }
    | {
        readonly kind: "new";
        readonly class: string;
      }
    | {
        readonly kind: "method";
        readonly target: unknown;
        readonly member: string;
        readonly class?: string;
      }
    | {
        readonly kind: "getField";
        readonly class?: string;
        readonly target?: unknown;
        readonly member: string;
      }
    | {
        readonly kind: "setField";
        readonly class?: string;
        readonly target?: unknown;
        readonly member: string;
      }
  );

/** What a method of a handle turns into inside `bridge.batch`: not a promise but a value the next call can use. */
export interface Pending<Value> {
  readonly $pending?: Value;
}

/** The arguments of a call in a batch: the values themselves, or results of earlier calls of the batch. */
export type Argument<Value> = Value | Pending<Value>;

type Method = (...args: never[]) => Promise<unknown>;

/** The methods of a handle, or the statics of a class, as a batch records them: each answers a `Pending`. */
export type Recorded<Source> = {
  [Key in keyof Source as Source[Key] extends Method ? Key : never]: Source[Key] extends (
    ...args: infer Parameters
  ) => Promise<infer Result>
    ? (...args: { [Index in keyof Parameters]: Argument<Parameters[Index]> }) => PendingOf<Result>
    : never;
};

/** A result of a call in a batch; it has the methods of the value, so the next call can be made on it. */
export type PendingOf<Value> = Pending<Value> & (Value extends object ? Recorded<Value> : unknown);

/** What a batch answers: each `Pending` in what the recording returned, replaced by its value. */
export type Resolved<Shape> =
  Shape extends Pending<infer Value>
    ? Value
    : Shape extends readonly unknown[]
      ? { [Index in keyof Shape]: Resolved<Shape[Index]> }
      : Shape extends object
        ? { [Key in keyof Shape]: Resolved<Shape[Key]> }
        : Shape;
