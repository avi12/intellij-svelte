import { requestFrameSchema, responseFrameSchema } from "#src/messaging/frame.js";
import type { Frame, RequestFrame } from "#src/messaging/frame.js";
import { jsonSchema } from "#src/messaging/json.js";
import { EmbedsMessageType } from "#src/protocol/areas/editor/embeds.js";
import { surfaceSchema } from "#src/protocol/areas/ui/rendering.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { WebViewMessageType } from "#src/protocol/areas/ui/web-view.js";
import { commitSchema, NO_ROOT } from "#src/protocol/names/ops.js";
import type { Commit } from "#src/protocol/names/ops.js";
import type { Transport, TransportListener } from "#src/transport/transport.js";

import { createEmbedTraffic } from "./wire/embed-traffic.ts";
import { createKeptEmbeds } from "./wire/embeds.ts";
import { createHandover } from "./wire/handover.ts";
import { createMirror, type HostMirror } from "./wire/mirror.ts";
import { createOwnFrames, isOwnId } from "./wire/own-frames.ts";
import { createTranslation } from "./wire/translation.ts";

// The development link to the IDE. The plugin goes on with its own element ids and surface names; this translates
// them, so that a redrawn component, or a plugin that starts again, takes over what the host already shows.

/** The messages besides commits and events that name an element. */
const NAMES_AN_ELEMENT: ReadonlySet<string> = new Set([
  RenderingMessageType.FOCUS_ELEMENT,
  WebViewMessageType.POST_WEB_VIEW_MESSAGE
]);
/** What the host says of a widget once, and a run that takes the widget over needs to hear again. */
const REPORTS: ReadonlySet<string> = new Set(["resize", "state", "scroll", "selectionchange"]);
/** How long a new run has to mount an embed of the run before, which is removed after that. */
const EMBED_CLAIM_LIMIT_MS = 15_000;

function elementId(data: RequestFrame["data"]) {
  const isObject = typeof data === "object" && data !== null && !Array.isArray(data);
  return isObject && typeof data["id"] === "number"
    ? {
        data,
        id: data["id"]
      }
    : undefined;
}

function renamed({ frame, nameOf }: { frame: RequestFrame; nameOf(id: number): number }) {
  const element = elementId(frame.data);
  if (!element) {
    return frame;
  }

  const id = nameOf(element.id);
  return id === element.id
    ? frame
    : {
        ...frame,
        data: {
          ...element.data,
          id
        }
      };
}

/**
 * Wraps the development link so that what the host shows outlives what drew it: a redrawn component's elements take
 * over the widgets of the ones before, and so does a whole new run of the plugin, embeds included.
 *
 * @param options - The link to the IDE, and what the host holds already, when an earlier process drew it.
 * @returns The link to run the plugin on; `adopt`, which takes the pairs of a redraw before its commit is sent;
 *   `handOver`, to call before a run stops, which keeps its teardown from the host; and `settle`, to call once the next
 *   one runs.
 * @example
 *   const { transport, adopt, handOver, settle } = createAdoptingTransport({ link });
 */
export function createAdoptingTransport({
  link,
  mirror = createMirror()
}: {
  link: Transport<Frame>;
  mirror?: HostMirror | undefined;
}) {
  const translation = createTranslation(mirror);
  const embeds = createKeptEmbeds(mirror);
  /** What names an element the host has not been given yet. */
  let deferred: RequestFrame[] = [];
  let listener: TransportListener | null = null;
  let isLeaving = false;
  const frames = createOwnFrames(() => listener);
  const { ownFrame, tell } = frames;

  function sendElementMessage(frame: RequestFrame) {
    link.send(
      renamed({
        frame,
        nameOf: translation.hostOf
      })
    );
  }

  const handover = createHandover({
    mirror,
    translation,
    onDrawn({ commits, kept }) {
      for (const commit of commits) {
        link.send(
          ownFrame({
            type: RenderingMessageType.COMMIT,
            data: commit
          })
        );
      }

      for (const frame of deferred) {
        sendElementMessage(frame);
      }

      deferred = [];
      for (const host of kept) {
        for (const [name, payload] of mirror.reports.get(host) ?? []) {
          tell(
            ownFrame({
              type: RenderingMessageType.EVENT,
              data: {
                id: translation.appOf(host),
                name,
                payload
              }
            })
          );
        }
      }
    }
  });

  function commit(frame: RequestFrame) {
    const { ops, root } = commitSchema.parse(frame.data);
    const named: Commit = {
      ops,
      ...(root && {
        root: {
          surface: embeds.hostName(root.surface),
          id: root.id
        }
      })
    };
    if (handover.isHolding) {
      handover.hold(named);
      return;
    }

    const translated = translation.operations(named.ops);
    const hostRoot = named.root && {
      surface: named.root.surface,
      id: named.root.id === NO_ROOT ? NO_ROOT : translation.hostOf(named.root.id)
    };
    if (hostRoot) {
      mirror.roots.set(hostRoot.surface, hostRoot.id);
    }

    link.send({
      ...frame,
      data: jsonSchema.parse({
        ops: translated,
        ...(hostRoot && {
          root: hostRoot
        })
      })
    });
  }

  const traffic = createEmbedTraffic({
    link,
    mirror,
    embeds,
    handover,
    frames
  });

  function outgoing(frame: RequestFrame) {
    // A run that is leaving takes nothing off the screen: the next one reconciles into it
    const isTeardown = frame.type === RenderingMessageType.COMMIT || frame.type === EmbedsMessageType.DISPOSE_EMBED;
    if (isLeaving && isTeardown) {
      return;
    }

    if (frame.type === RenderingMessageType.COMMIT) {
      commit(frame);
    } else if (frame.type === EmbedsMessageType.EMBED_SURFACE) {
      traffic.place(frame);
    } else if (frame.type === EmbedsMessageType.MOVE_EMBED) {
      traffic.move(frame);
    } else if (frame.type === EmbedsMessageType.DISPOSE_EMBED) {
      traffic.dispose(frame);
    } else if (!NAMES_AN_ELEMENT.has(frame.type)) {
      link.send(frame);
    } else if (handover.isHolding) {
      deferred.push(frame);
    } else {
      sendElementMessage(frame);
    }
  }

  function noteReport(frame: RequestFrame) {
    const element = elementId(frame.data);
    const name = element?.data["name"];
    const payload = element?.data["payload"];
    const isReport = typeof name === "string" && REPORTS.has(name) && payload !== undefined;
    if (!element || !isReport) {
      return;
    }

    const byName = mirror.reports.get(element.id) ?? new Map();
    mirror.reports.set(element.id, byName.set(name, payload));
  }

  /** The frame as the running plugin must hear it, or nothing when it is not for it. */
  function incoming(frame: RequestFrame) {
    if (frame.type === RenderingMessageType.EVENT) {
      noteReport(frame);
      return renamed({
        frame,
        nameOf: translation.appOf
      });
    }

    const isOpened = frame.type === RenderingMessageType.SURFACE_OPENED;
    const isClosed = frame.type === RenderingMessageType.SURFACE_CLOSED;
    const surface = surfaceSchema.safeParse(frame.data).data?.surface;
    const isAboutSurface = surface !== undefined && (isOpened || isClosed);
    if (!isAboutSurface) {
      return frame;
    }

    const isOrphan = embeds.isOrphan(surface);
    if (isClosed) {
      embeds.closed(surface);
      handover.forget(surface);
    }

    if (isOrphan) {
      return null;
    }

    const name = embeds.appName(surface);
    return name === surface
      ? frame
      : {
          ...frame,
          data: {
            surface: name
          }
        };
  }

  const transport: Transport<Frame> = {
    send(frame) {
      const request = requestFrameSchema.safeParse(frame);
      if (request.success) {
        outgoing(request.data);
        return;
      }

      if (!isOwnId(frame.id)) {
        link.send(frame);
      }
    },
    listen(next) {
      listener = next;
      isLeaving = false;
      deferred = [];
      translation.restart();
      traffic.restart();
      handover.begin();
      return link.listen({
        message(value) {
          const request = requestFrameSchema.safeParse(value);
          if (!request.success) {
            const response = responseFrameSchema.safeParse(value);
            const isAnswerToOwn = response.success && isOwnId(response.data.id);
            if (response.success) {
              traffic.answered(response.data);
            }

            if (!isAnswerToOwn) {
              next.message(value);
            }

            return;
          }

          const translated = incoming(request.data);
          if (translated) {
            // The frame as it came, unless something in it was translated
            next.message(translated === request.data ? value : jsonSchema.parse(translated));
          }
        },
        malformed: reason => next.malformed(reason),
        closed: () => next.closed()
      });
    }
  };

  return {
    transport,
    adopt: translation.adopt,
    handOver() {
      isLeaving = true;
      handover.clear();
    },
    settle() {
      setTimeout(traffic.removeUnclaimed, EMBED_CLAIM_LIMIT_MS).unref();
    }
  };
}
