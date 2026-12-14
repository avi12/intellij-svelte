// chrome.runtime.sendMessage and onMessage between the plugin and its offscreen document. The page has the same two
// from the host's script; what travels is { id, request } and, back, { id, response } or { id, error }.

import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { OffscreenMessageType } from "#src/protocol/areas/web/windows/offscreen.js";

const NO_RECEIVER = "Could not establish connection. Receiving end does not exist.";

const requestSchema = z.object({
  id: z.string(),
  request: z.json()
});
const replySchema = z.object({
  id: z.string(),
  response: z.json().optional(),
  error: z.string().optional()
});

/** Who sent a message: the plugin's id, as `chrome.runtime.MessageSender`. */
export interface MessageSender {
  readonly id: string;
}

/** A listener of `runtime.onMessage`: answer with `sendResponse` (return `true` to do it later) or return a promise. */
export type MessageListener = (
  message: unknown,
  sender: MessageSender,
  sendResponse: (response: unknown) => void
) => unknown;

const listeners = new Map<MessageListener, () => void>();
const pending = new Map<string, PromiseWithResolvers<unknown>>();
let isDocumentOpen = false;
let lastRequest = 0;

/** `chrome.runtime.onMessage`: what the offscreen document sends. */
export const onMessage = {
  addListener(listener: MessageListener) {
    if (!listeners.has(listener)) {
      listeners.set(
        listener,
        holdUntilStop(() => listeners.delete(listener))
      );
    }
  },
  removeListener(listener: MessageListener) {
    listeners.get(listener)?.();
    listeners.delete(listener);
  },
  hasListener: (listener: MessageListener) => listeners.has(listener),
  hasListeners: () => listeners.size > 0
};

function post(message: unknown) {
  ideLink().notify(OffscreenMessageType.POST_OFFSCREEN_MESSAGE, {
    message: z.json().parse(JSON.parse(JSON.stringify(message)))
  });
}

/** Says whether there is a document to talk to; one that goes or loads anew answers nothing it was asked. */
export function setDocumentOpen(isOpen: boolean) {
  isDocumentOpen = isOpen;
  for (const { reject } of pending.values()) {
    reject(new Error("The offscreen document closed before it answered"));
  }

  pending.clear();
}

/**
 * `chrome.runtime.sendMessage`: asks the offscreen document and resolves with its answer.
 *
 * @example
 *   const size = await runtime.sendMessage<{ bytes: number }>({ type: "encode" });
 */
export function sendMessage<Response = unknown>(message: unknown): Promise<Response>;
export async function sendMessage(message: unknown) {
  if (!isDocumentOpen) {
    throw new Error(`${NO_RECEIVER} Call offscreen.createDocument() first`);
  }

  const id = `plugin-${++lastRequest}`;
  const answer = Promise.withResolvers<unknown>();
  pending.set(id, answer);
  post({
    id,
    request: message ?? null
  });
  return answer.promise;
}

function answerRequest({ id, request, sender }: { id: string; request: unknown; sender: () => MessageSender }) {
  let isAnswered = false;
  function reply(response: unknown) {
    if (!isAnswered) {
      isAnswered = true;
      post({
        id,
        response: response ?? null
      });
    }
  }

  let isLater = false;
  for (const listener of listeners.keys()) {
    const returned = listener(request, sender(), reply);
    const isPromise = returned instanceof Promise;
    if (isPromise) {
      returned.then(reply, (error: unknown) =>
        post({
          id,
          error: String(error)
        })
      );
    }

    isLater ||= isPromise || returned === true;
  }

  if (!isLater) {
    reply(null);
  }
}

/** Takes what the document posted: a request of the page, or its answer to one of the plugin's. */
export function receiveFromDocument({ message, sender }: { message: unknown; sender: () => MessageSender }) {
  const request = requestSchema.safeParse(message);
  if (request.success) {
    answerRequest({
      ...request.data,
      sender
    });
    return;
  }

  const reply = replySchema.safeParse(message);
  if (!reply.success) {
    return;
  }

  const { id, response, error } = reply.data;
  const waiting = pending.get(id);
  pending.delete(id);

  if (error === undefined) {
    waiting?.resolve(response);
  } else {
    waiting?.reject(new Error(error));
  }
}
