import type { Frame } from "#src/messaging/frame.js";
import { asError, defineMessaging, MessagingClosedError, MessagingError } from "#src/messaging/messaging.js";
import type { MessagingOptions } from "#src/messaging/messaging.js";
import type {
  GetReturnType,
  MessageHandler,
  RemoveListener,
  SendArguments,
  SendOptions
} from "#src/messaging/protocol-map.js";
import type { Transport } from "#src/transport/transport.js";

import { SessionMessageType } from "./areas/platform/session.ts";
import type { IdeProtocolMap } from "./protocol-map.ts";
import { MESSAGE_SCHEMAS } from "./schemas/schemas.ts";

type MessageName = keyof IdeProtocolMap;
type RawSend = (type: MessageName, data?: unknown, options?: SendOptions<unknown>) => Promise<unknown>;

/** One end of the conversation with the host, every message checked against `MESSAGE_SCHEMAS`. */
export interface IdeLink {
  /**
   * Asks the other end and resolves with its answer. Rejects with a `CapabilityUnavailableError` when the project lacks
   * something the message takes, whichever message it is, and with the signal's reason once that aborts: the host then
   * ends the work, unless it runs in the queue of the IDE's messages, which finishes what it started.
   */
  sendMessage<TType extends MessageName>(
    ...parameters: SendArguments<IdeProtocolMap, TType>
  ): Promise<GetReturnType<IdeProtocolMap[TType]>>;
  notify<TType extends MessageName>(...parameters: SendArguments<IdeProtocolMap, TType>): void;
  onMessage<TType extends MessageName>(type: TType, handler: MessageHandler<IdeProtocolMap, TType>): RemoveListener;

  /**
   * Ends this end of the link without failing what it asked: under `dev` a run that stops while a request is in
   * flight (a fetch's download, a clip being played) still gets its answer, which the host sends after the swap.
   */
  close(): void;
}

declare global {
  /**
   * The ids of the requests every IDE link of the process makes. On the global object: a dev swap loads further copies
   * of this module, and a run that stops is still owed answers while the next one asks under ids of its own.
   */
  var intellijSvelteIdeLinkIds: { last: number } | undefined;
}

const requestIds = (globalThis.intellijSvelteIdeLinkIds ??= { last: 0 });

function nextRequestId() {
  requestIds.last += 1;
  return requestIds.last;
}

function parseWire({ type, part, value }: { type: MessageName; part: "data" | "returns"; value: unknown }) {
  const parsed = MESSAGE_SCHEMAS[type][part].safeParse(value);
  if (!parsed.success) {
    throw new MessagingError(`message "${type}" ${part} is malformed: ${parsed.error.message}`);
  }

  return parsed.data;
}

/**
 * Typed messaging over a transport, with the wire checked: what arrives for a
 * handler and what an answer carries are parsed by the message's schema, and a
 * mismatch rejects instead of reaching the app. A request whose signal aborts is
 * given up with `cancelRequest`.
 *
 * @param options - The transport and how the link reacts to errors and a close.
 * @returns The link, typed by `IdeProtocolMap`.
 */
export function createIdeLink({ transport, ...options }: MessagingOptions & { transport: Transport<Frame> }) {
  const messaging = defineMessaging<IdeProtocolMap>({
    transport,
    nextId: nextRequestId,
    cancelMessage: SessionMessageType.CANCEL_REQUEST,
    ...options
  });
  const link: IdeLink = {
    async sendMessage(...parameters) {
      const [type, data, { signal, onLateAnswer } = {}] = parameters;

      // The schema is this message's own, so what it parses is the message's declared return type.
      function parseAnswer(value: unknown) {
        return parseWire({
          type,
          part: "returns",
          value
        }) as Awaited<ReturnType<typeof link.sendMessage>>;
      }

      // The overload set is typed by the map; the schemas are what check it at run time.
      return parseAnswer(
        await (messaging.sendMessage as RawSend)(type, data, {
          signal,
          onLateAnswer: value => onLateAnswer?.(parseAnswer(value) as Parameters<typeof onLateAnswer>[0])
        })
      );
    },
    notify(...parameters) {
      void (link.sendMessage as RawSend)(...(parameters as Parameters<RawSend>)).catch((error: unknown) => {
        // A link that closed first leaves nobody to tell: the other end is gone.
        const isLinkClosed = error instanceof MessagingClosedError;
        if (isLinkClosed) {
          return;
        }

        options.onError?.(asError(error));
      });
    },
    onMessage(type, handler) {
      return messaging.onMessage(type, message => {
        // The schema is this message's own, so what it parses is the message's declared data type.
        const data = parseWire({
          type,
          part: "data",
          value: message.data
        }) as typeof message.data;
        return handler({
          ...message,
          data
        });
      });
    },
    close() {
      messaging.drain();
    }
  };
  return link;
}
