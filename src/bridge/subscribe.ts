import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import type { BridgeEvent } from "#src/protocol/areas/platform/bridge.js";
import { BridgeMessageType } from "#src/protocol/areas/platform/bridge.js";
import type { IdeLink } from "#src/protocol/link.js";

import { decodeResult } from "./calls/call.ts";
import type { Topic } from "./types.ts";

type Listener = Readonly<Record<string, ((...args: unknown[]) => unknown) | undefined>>;

/** The subscriptions of one link: who hears each, and the one handler that routes the host's events to them. */
interface Subscriptions {
  readonly listeners: Map<number, Listener>;
}

const byLink = new WeakMap<IdeLink, Subscriptions>();
let lastSubscriptionId = 0;

function dispatch({ listeners }: Subscriptions, event: BridgeEvent) {
  const handler = listeners.get(event.subscriptionId)?.[event.method];
  handler?.(...event.args.map(decodeResult));
}

function subscriptionsOf(link: IdeLink) {
  const existing = byLink.get(link);
  if (existing) {
    return existing;
  }

  const subscriptions: Subscriptions = { listeners: new Map() };
  link.onMessage(BridgeMessageType.BRIDGE_EVENT, ({ data }) => dispatch(subscriptions, data));
  byLink.set(link, subscriptions);
  return subscriptions;
}

/**
 * Hears a listener topic of the IDE's message bus: the methods of the listener you give are called, in the
 * order the IDE called them, with the arguments it passed (objects as handles). The calls are asynchronous: the IDE
 * does not wait for you, so a listener method cannot answer a question the IDE asks; those get false, zero or null.
 *
 * @example
 * const stop = await bridge.subscribe(FileEditorManagerListener.TOPIC, {
 *   fileOpened: async (_source, file) => console.error("opened", await file.getName())
 * });
 *
 * @param topic - A topic from `intellij-svelte/bridge/types`, like `FileEditorManagerListener.TOPIC`.
 * @param listener - The methods of the topic's listener you want to hear; leave out the rest.
 * @returns What stops the listening; it also stops when the plugin does.
 */
export async function subscribe<Events>(topic: Topic<Events>, listener: Partial<Events>) {
  const link = ideLink();
  const { listeners } = subscriptionsOf(link);
  const subscriptionId = lastSubscriptionId++;
  listeners.set(subscriptionId, listener as Listener);
  try {
    await link.sendMessage(BridgeMessageType.BRIDGE_SUBSCRIBE, {
      subscriptionId,
      topicClass: topic.topicClass,
      topicField: topic.topicField,
      listenerClass: topic.listenerClass,
      scope: topic.scope
    });
  } catch (error) {
    listeners.delete(subscriptionId);
    throw error;
  }

  const letGo = holdUntilStop(stop);

  function stop() {
    letGo();
    listeners.delete(subscriptionId);
    link.notify(BridgeMessageType.BRIDGE_UNSUBSCRIBE, { subscriptionId });
  }

  return stop;
}
