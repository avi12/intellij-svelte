import type { Transport } from "#src/transport/transport.js";

import { CapabilityUnavailableError } from "./capability-error.ts";
import type { Frame, RequestFrame, ResponseFrame } from "./frame.ts";
import { requestFrameSchema, responseFrameSchema } from "./frame.ts";
import type { Json, WireValue } from "./json.ts";
import type { GetReturnType, MessageHandler, RemoveListener, SendArguments } from "./protocol-map.ts";

/**
 * What goes wrong at the messaging layer: a handler that threw (the sender
 * rejects with its message), a message nobody handles, a timeout, or a frame
 * that is not a message.
 */
export class MessagingError extends Error {
  override readonly name: string = "MessagingError";
}

/**
 * A thrown value as an `Error`: itself when it is one, else a `MessagingError` that says it.
 *
 * @param error - What a `catch` caught.
 * @returns The error.
 * @example
 *   onError(asError(error));
 */
export function asError(error: unknown) {
  return error instanceof Error ? error : new MessagingError(String(error));
}

/** What a pending `sendMessage` rejects with when the link closes first. */
export class MessagingClosedError extends MessagingError {
  override readonly name: string = "MessagingClosedError";

  constructor() {
    super("the link closed before the message was answered");
  }
}

/** How one end of a link reacts to what it cannot answer. */
export interface MessagingOptions {
  /** A request unanswered for this long rejects; unlimited when absent. */
  timeoutMilliseconds?: number;

  /**
   * A request whose type has no handler here is answered with an error; this
   * also reports it.
   */
  onUnhandled?(frame: RequestFrame): void;

  /** A frame that is neither a request nor a response, or a handler that threw. */
  onError?(error: Error): void;

  /** The current time for a request's timestamp. */
  now?(): number;

  /** The link closed: nothing more arrives, and what was waiting has been rejected. */
  onClosed?(): void;

  /**
   * The id of the next request; a counter of this end's own when absent. Ends that take turns on one transport share
   * one, so an answer meant for one never settles another's request.
   */
  nextId?(): number;

  /**
   * The message that tells the other end to stop working on a request, sent with `{ requestId }` when the signal of its
   * `sendMessage` aborts. When absent, the other end works on and its answer is dropped.
   */
  cancelMessage?: string;
}

/** One end of a link: the link's transport, and how that end reacts. */
export interface MessagingSetup extends MessagingOptions {
  transport: Transport<Frame>;
}

/** One end of a typed link, as `defineMessaging` returns it. */
export interface Messaging<TProtocolMap> {
  /**
   * Sends a message and resolves with what the other end's handler returns. Rejects with what that handler threw, with
   * a timeout, when the link closes, or when the signal of its options aborts.
   */
  sendMessage<TType extends keyof TProtocolMap & string>(
    ...parameters: SendArguments<TProtocolMap, TType>
  ): Promise<GetReturnType<TProtocolMap[TType]>>;

  /**
   * Answers messages of one type. A type takes one handler; the returned
   * function removes it.
   */
  onMessage<TType extends keyof TProtocolMap & string>(
    type: TType,
    handler: MessageHandler<TProtocolMap, TType>
  ): RemoveListener;

  /**
   * Sends a message and does not wait for the answer. A link that is closed,
   * or closes before the other end answers, is no error: the other end is
   * gone and there is no one to tell, so nothing is left to reject unhandled.
   * Any other failure goes to `onError`.
   */
  notify<TType extends keyof TProtocolMap & string>(...parameters: SendArguments<TProtocolMap, TType>): void;

  /** Removes every handler, leaving the link open. */
  removeAllListeners(): void;

  /** Stops listening and rejects what is still waiting. */
  close(): void;

  /**
   * Ends this end without failing what it asked: handlers are removed and new messages reject, but the answers still
   * owed settle their requests, and the end stops listening once the last has come. A close of the link rejects them.
   */
  drain(): void;
}

interface Pending {
  resolve(value: WireValue): void;
  reject(error: Error): void;
  /** Lets go of the timer and the signal that would end the wait. */
  release(): void;
}

/** What a link not yet listened to stops. */
function doNothing() {}

/** Why a request failed, from its answer: what the project lacks when the answer names it, else the text. */
function failureOf({ error, missing }: { error: string; missing?: ResponseFrame["missing"] }) {
  return missing === undefined
    ? new MessagingError(error)
    : new CapabilityUnavailableError({
        capability: missing,
        message: error
      });
}

/**
 * `defineExtensionMessaging` from webext-core for any link the state
 * channel's transports provide (stdio, a worker's MessagePort, memory):
 * `sendMessage(type, data)` resolves with what the other end's
 * `onMessage(type, handler)` returns, and rejects with what it threw.
 *
 * @example
 *   const messaging = defineMessaging<{ add(todo: string): number }>({ transport });
 *   const count = await messaging.sendMessage("add", "Write docs");
 */
export function defineMessaging<TProtocolMap>({
  transport,
  now = Date.now,
  onError = () => {},
  onUnhandled = () => {},
  onClosed = () => {},
  timeoutMilliseconds,
  nextId,
  cancelMessage
}: MessagingSetup) {
  const pending = new Map<number, Pending>();
  const handlers = new Map<string, (frame: RequestFrame) => WireValue | Promise<WireValue>>();
  let nextIdentifier = 0;
  let isClosed = false;
  let isDraining = false;
  let stopListening: () => void = doNothing;

  function newId() {
    nextIdentifier += 1;
    return nextId?.() ?? nextIdentifier;
  }

  function forget(id: number) {
    pending.delete(id);
    const isDrained = isDraining && pending.size === 0;
    if (isDrained) {
      stopListening();
    }
  }

  function respond(frame: ResponseFrame) {
    transport.send(frame);
  }

  async function answer(request: RequestFrame) {
    const handler = handlers.get(request.type);
    const isHandled = handler !== undefined;
    if (!isHandled) {
      onUnhandled(request);
      respond({
        id: request.id,
        error: `no handler for message "${request.type}"`
      });
      return;
    }

    try {
      const response = await handler(request);
      respond({
        id: request.id,
        // JSON.stringify drops the undefined members an object may carry, so this is JSON on the wire.
        response: (response === undefined ? null : response) as Json
      });
    } catch (error) {
      const failure = asError(error);
      onError(failure);
      respond({
        id: request.id,
        error: failure.message,
        ...(failure instanceof CapabilityUnavailableError && {
          missing: failure.capability
        })
      });
    }
  }

  function settle(frame: ResponseFrame) {
    const waiting = pending.get(frame.id);
    const isWaiting = waiting !== undefined;
    if (!isWaiting) {
      return;
    }

    forget(frame.id);
    waiting.release();

    const { error, missing } = frame;
    const hasError = typeof error === "string";
    if (hasError) {
      waiting.reject(
        failureOf({
          error,
          missing
        })
      );
    } else {
      waiting.resolve(frame.response);
    }
  }

  function rejectAll(error: Error) {
    for (const waiting of pending.values()) {
      waiting.release();
      waiting.reject(error);
    }
    pending.clear();
  }

  /** Tells the other end to stop. Straight over the transport, so an end that drains says it too. */
  function cancel(requestId: number) {
    if (cancelMessage === undefined) {
      return;
    }

    transport.send({
      id: newId(),
      type: cancelMessage,
      data: {
        requestId
      },
      timestamp: now()
    });
  }

  const stop = transport.listen({
    message(value) {
      const request = requestFrameSchema.safeParse(value);
      const response = responseFrameSchema.safeParse(value);
      // A draining end only hears its answers: a request is the next run's (or nobody's) to answer, and a "no handler"
      // from this end would settle it with an error first
      if (request.success) {
        if (!isDraining) {
          void answer(request.data);
        }
      } else if (response.success) {
        settle(response.data);
      } else {
        onError(new MessagingError(`not a message frame: ${JSON.stringify(value)}`));
      }
    },
    malformed(reason) {
      onError(new MessagingError(reason));
    },
    closed() {
      isClosed = true;
      rejectAll(new MessagingClosedError());
      onClosed();
    }
  });
  stopListening = stop;

  const messaging: Messaging<TProtocolMap> = {
    sendMessage(...parameters) {
      const [type, data, { signal, onLateAnswer = doNothing } = {}] = parameters;
      if (isClosed) {
        return Promise.reject(new MessagingClosedError());
      }

      const id = newId();
      return new Promise((resolve, reject) => {
        signal?.throwIfAborted();
        const timer =
          timeoutMilliseconds === undefined
            ? undefined
            : setTimeout(() => {
                forget(id);
                release();
                reject(new MessagingError(`no answer to message "${type}" in ${timeoutMilliseconds} ms`));
              }, timeoutMilliseconds);

        function release() {
          clearTimeout(timer);
          signal?.removeEventListener("abort", abort);
        }

        function abort() {
          release();
          // The answer is still owed: the other end says how the work ended, and may have been done before it heard
          pending.set(id, {
            resolve(answer) {
              try {
                // The same trust as below
                onLateAnswer(answer as Parameters<typeof onLateAnswer>[0]);
              } catch (error) {
                onError(asError(error));
              }
            },
            reject: doNothing,
            release: doNothing
          });
          cancel(id);
          reject(signal?.reason);
        }

        signal?.addEventListener("abort", abort, { once: true });
        pending.set(id, {
          // The same trust as onMessage below: the answer is taken to be its
          // message's declared return type.
          resolve: answer => resolve(answer as Parameters<typeof resolve>[0]),
          reject,
          release
        });
        transport.send({
          id,
          type,
          // JSON.stringify drops the undefined members an object may carry, so this is JSON on the wire.
          data: (data === undefined ? null : data) as Json,
          timestamp: now()
        });
      });
    },
    notify(...parameters) {
      void messaging.sendMessage(...parameters).catch((error: unknown) => {
        const isLinkClosed = error instanceof MessagingClosedError;
        if (isLinkClosed) {
          return;
        }

        onError(asError(error));
      });
    },
    onMessage(type, handler) {
      const hasHandler = handlers.has(type);
      if (hasHandler) {
        throw new MessagingError(`message "${type}" already has a handler`);
      }

      // The wire carries JSON the protocol map describes but cannot check: the
      // frame's data is taken to be its message's data, as webext-core does.
      handlers.set(type, frame => handler(frame as Parameters<typeof handler>[0]));
      return () => {
        handlers.delete(type);
      };
    },
    removeAllListeners() {
      handlers.clear();
    },
    close() {
      isClosed = true;
      stop();
      handlers.clear();
      rejectAll(new MessagingClosedError());
    },
    drain() {
      isClosed = true;
      isDraining = true;
      handlers.clear();

      if (pending.size === 0) {
        stop();
      }
    }
  };
  return messaging;
}
