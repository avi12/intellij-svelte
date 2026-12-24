import { setImmediate as nextTick } from "node:timers/promises";

import { runPlugin } from "#src/app/run-plugin.js";
import type { PluginDefinition, RunOptions } from "#src/app/run-plugin.js";
import { requestFrameSchema } from "#src/messaging/frame.js";
import type { Frame } from "#src/messaging/frame.js";
import type { Json } from "#src/messaging/json.js";
import type { MessageHandler } from "#src/messaging/protocol-map.js";
import { installPolyfills } from "#src/polyfills/table.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import type { ActionContext } from "#src/protocol/areas/ui/actions.js";
import { ActionsMessageType } from "#src/protocol/areas/ui/actions.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { createIdeLink } from "#src/protocol/link.js";
import { MessageType, PROTOCOL_VERSION } from "#src/protocol/names/message-type.js";
import type { Commit } from "#src/protocol/names/ops.js";
import type { IdeProtocolMap } from "#src/protocol/protocol-map.js";
import { MemoryEnd } from "#src/transport/memory.js";
import type { Transport, TransportListener } from "#src/transport/transport.js";

import { bookmarksFake } from "./areas/data/bookmarks.ts";
import { documentsFake } from "./areas/data/documents.ts";
import { downloadsFake } from "./areas/data/downloads.ts";
import { filesFake } from "./areas/data/files.ts";
import { storageFake } from "./areas/data/storage.ts";
import { canvasFake } from "./areas/runtime/canvas.ts";
import type { FakeAreaContext } from "./areas/runtime/context.ts";
import { mediaFake } from "./areas/runtime/media.ts";
import { runtimeFake } from "./areas/runtime/runtime.ts";
import { badgeFake } from "./areas/windows/badge.ts";
import { commandsFake } from "./areas/windows/commands.ts";
import { offscreenFake } from "./areas/windows/offscreen.ts";
import { panelsFake } from "./areas/windows/panels.ts";
import { pictureInPictureFake } from "./areas/windows/picture-in-picture.ts";
import { printingFake } from "./areas/windows/printing.ts";
import { screensFake } from "./areas/windows/screens.ts";
import { tabsFake } from "./areas/windows/tabs.ts";

/** A message the plugin sent to the IDE, in the order it was sent. */
export interface SentMessage {
  readonly type: string;
  readonly data: unknown;
}

/** What `createFakeIde` takes: what the plugin is made of, and the files the fake IDE holds. */
export type FakeIdeOptions = PluginDefinition &
  Pick<RunOptions, "onError" | "setup"> & {
    /** Files by absolute path and their text: `readDocument` and `applyEdits` are answered from them. */
    readonly documents?: Readonly<Record<string, string>>;
    /** Answers for host calls, by message name: `{ readSecret: () => "token" }`; typed by what the call carries and returns. */
    readonly answers?: FakeIdeAnswers;
  };

/** Handlers for the calls a plugin makes to the host, by message name (`readThemeColors`, `readSecret`, ...). */
export type FakeIdeAnswers = {
  readonly [Type in keyof IdeProtocolMap]?: MessageHandler<IdeProtocolMap, Type>;
};

const NO_ACTION_CONTEXT: ActionContext = {
  path: null,
  selectedPaths: [],
  selectionStart: null,
  selectionEnd: null,
  place: null,
  isSelected: null
};
const MESSAGE_NAMES: readonly string[] = Object.values(MessageType);

function isMessageName(name: string): name is keyof IdeProtocolMap {
  return MESSAGE_NAMES.includes(name);
}

/**
 * A plugin running against an IDE that is a few lines of code, over an in-memory link: the host's end records
 * everything the plugin sends and lets a test play the IDE (open a tool window, click, run an action, change a file).
 *
 * @example
 * const ide = await createFakeIde({ actions: { greet: () => notify("hi") }, documents: { "/a.txt": "hello" } });
 * await ide.performAction("greet");
 * console.log(ide.messages.map(({ type }) => type));
 * await ide.stop();
 *
 * @param options - The plugin's tool windows, actions, background and features; `documents` the IDE holds; `answers` for other host calls.
 * @returns The host's link, what was recorded, `unanswered` host calls, the IDE's moves, and `stop`.
 */
export async function createFakeIde({ documents, answers, ...definition }: FakeIdeOptions = {}) {
  // A built plugin brings along what its code needs of the language; a test runs the code without a build
  installPolyfills();
  const [hostEnd, pluginEnd] = MemoryEnd.pair<Frame>();
  const messages: SentMessage[] = [];
  const recording: Transport<Frame> = {
    send: frame => hostEnd.send(frame),
    listen: listener =>
      hostEnd.listen({
        ...listener,
        message(value) {
          const request = requestFrameSchema.safeParse(value);
          if (request.success) {
            messages.push({
              type: request.data.type,
              data: request.data.data
            });
          }

          listener.message(value);
        }
      })
  };
  const unanswered: string[] = [];
  const host = createIdeLink({
    transport: recording,
    onUnhandled({ type }) {
      // A plugin that gives a call up asks for nothing a test would answer; `messages` still holds it
      const isQuestion = type !== SessionMessageType.CANCEL_REQUEST;
      if (isQuestion) {
        unanswered.push(type);
      }
    }
  });
  const commits: Commit[] = [];
  host.onMessage(SessionMessageType.HELLO, () => ({ version: PROTOCOL_VERSION }));
  host.onMessage(RenderingMessageType.COMMIT, ({ data }) => {
    commits.push(data);
  });

  /** Lets what the plugin does in answer (a render, a message) happen before the test looks. */
  async function settle() {
    await nextTick();
    await nextTick();
  }

  // What the areas of `areas/` answer and the moves they give a test
  const context: FakeAreaContext = {
    host,
    settle
  };
  const areas = {
    ...documentsFake({
      ...context,
      documents
    }),
    ...downloadsFake(context),
    ...tabsFake(context),
    ...commandsFake(context),
    ...storageFake(context),
    ...filesFake(context),
    ...bookmarksFake(context),
    ...runtimeFake(context),
    ...mediaFake(context),
    ...canvasFake(context),
    ...badgeFake(context),
    ...screensFake(context),
    ...offscreenFake(context),
    ...pictureInPictureFake(context),
    ...printingFake(context),
    ...panelsFake(context)
  };

  /** Registers the test's answer to one message name, if it gave one. */
  function register<Type extends keyof IdeProtocolMap>(type: Type) {
    const handler = answers?.[type];
    if (handler !== undefined) {
      host.onMessage(type, handler);
    }
  }

  for (const name of Object.keys(answers ?? {})) {
    if (isMessageName(name)) {
      register(name);
    }
  }

  // The plugin's end, which the test can close as the IDE closes the app's input
  let pluginListener: TransportListener | undefined;
  const pluginTransport: Transport<Frame> = {
    send: frame => pluginEnd.send(frame),
    listen(listener) {
      pluginListener = listener;
      return pluginEnd.listen(listener);
    }
  };
  const stopPlugin = await runPlugin({
    ...definition,
    transport: pluginTransport,
    onClosed() {}
  });

  return {
    ...areas,
    /** The IDE's end of the link: `host.sendMessage(...)` asks the plugin, `host.onMessage(...)` answers it. */
    host,
    /** Every commit the plugin drew, in order. */
    commits,
    /** Every message the plugin sent, in order, including the handshake and the commits. */
    messages,
    /** The names of host calls the plugin made that nothing answered, in order. */
    unanswered,
    /** The operations of every commit, in order. */
    get ops() {
      return commits.flatMap(({ ops }) => ops);
    },
    /** The data of every message of one type the plugin sent. */
    sent(type: string) {
      return messages.filter(message => message.type === type).map(({ data }) => data);
    },
    /** Answers a message the plugin sends (`MessageType.LIST_FONTS`, ...); returns what removes the answer. */
    answer<Type extends keyof IdeProtocolMap>(type: Type, handler: MessageHandler<IdeProtocolMap, Type>) {
      return host.onMessage(type, handler);
    },
    async openSurface(surface: string) {
      await host.sendMessage(RenderingMessageType.SURFACE_OPENED, { surface });
      await settle();
    },
    async closeSurface(surface: string) {
      await host.sendMessage(RenderingMessageType.SURFACE_CLOSED, { surface });
      await settle();
    },
    async fireEvent({ id, name, payload = null }: { id: number; name: string; payload?: Json }) {
      await host.sendMessage(RenderingMessageType.EVENT, {
        id,
        name,
        payload
      });
      await settle();
    },
    async performAction(actionId: string, context: Partial<ActionContext> = {}) {
      await host.sendMessage(ActionsMessageType.ACTION_PERFORMED, {
        actionId,
        context: {
          ...NO_ACTION_CONTEXT,
          ...context
        }
      });
      await settle();
    },
    settle,
    /** Closes the plugin's input, as the IDE does when the project closes or the IDE quits. */
    async close() {
      pluginListener?.closed();
      await settle();
    },
    /** Unmounts everything and closes the link. */
    async stop() {
      stopPlugin();
      await settle();
    }
  };
}
