import { requestFrameSchema, responseFrameSchema } from "#src/messaging/frame.js";
import type { Frame } from "#src/messaging/frame.js";
import type { Json } from "#src/messaging/json.js";
import { CUSTOM_EDITORS_SCHEMAS } from "#src/protocol/areas/editor/custom-editors.js";
import { CustomEditorsMessageType } from "#src/protocol/areas/editor/custom-editors.js";
import { isEmbedSurface } from "#src/protocol/areas/editor/embeds.js";
import { SessionMessageType } from "#src/protocol/areas/platform/session.js";
import { surfaceSchema } from "#src/protocol/areas/ui/rendering.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import type { Transport, TransportListener } from "#src/transport/transport.js";

// Requests the transport makes up are numbered from here, far above what the
// host counts to, so their answers can be told apart and kept from the host.
const FIRST_REPLAY_ID = 2 ** 40;

/**
 * Wraps the link to the IDE so the plugin can be run again over it. The IDE
 * says its theme and environment, a tool window opened, and which file an editor tab shows, only once; this
 * remembers them and says them again to each new run, and outlives the runs: a run that stops listening
 * does not close the link. Requests go to the newest run alone; an answer goes to every run still listening, so a run
 * that stopped with a request in flight still gets its answer.
 *
 * @param options - The real link, listened to once for the life of the process, and what runs when the IDE closes it.
 * @returns A transport each run of the plugin listens to in turn.
 */
export function createReplayTransport({ link, onClosed }: { link: Transport<Frame>; onClosed(): void }) {
  const openSurfaces = new Set<string>();
  /** What the IDE said each editor tab shows, said again before the tab itself. */
  const surfaceFiles = new Map<
    string,
    {
      surface: string;
      path: string;
    }
  >();
  let current: TransportListener | null = null;
  /** Every run that listens: the ones before the current one are waiting for answers to what they asked. */
  const listening = new Set<TransportListener>();
  let isFirstRun = true;
  /** The last theme and environment the IDE told, by message type: it tells them only as the link opens or they change. */
  const environment = new Map<string, Json>();
  let nextReplayId = FIRST_REPLAY_ID;

  function trackEnvironment(value: unknown) {
    const request = requestFrameSchema.safeParse(value);
    const isEnvironment =
      request.data?.type === SessionMessageType.THEME_CHANGED ||
      request.data?.type === SessionMessageType.ENVIRONMENT_CHANGED;
    const data = request.data?.data;
    const isKept = request.success && isEnvironment && data !== undefined;
    if (isKept) {
      environment.set(request.data.type, data);
    }
  }

  function trackSurface(value: unknown) {
    const request = requestFrameSchema.safeParse(value);
    const surface = surfaceSchema.safeParse(request.data?.data);
    // An embed is removed when its run stops, so the next run is never told of it.
    if (!request.success || !surface.success || isEmbedSurface(surface.data.surface)) {
      return;
    }

    if (request.data.type === RenderingMessageType.SURFACE_OPENED) {
      openSurfaces.add(surface.data.surface);
    } else if (request.data.type === CustomEditorsMessageType.CUSTOM_EDITOR_FILE) {
      const file = CUSTOM_EDITORS_SCHEMAS[CustomEditorsMessageType.CUSTOM_EDITOR_FILE].data.safeParse(
        request.data.data
      );
      if (file.success) {
        surfaceFiles.set(surface.data.surface, file.data);
      }
    } else if (request.data.type === RenderingMessageType.SURFACE_CLOSED) {
      openSurfaces.delete(surface.data.surface);
      surfaceFiles.delete(surface.data.surface);
    }
  }

  link.listen({
    message(value) {
      if (responseFrameSchema.safeParse(value).success) {
        for (const listener of listening) {
          listener.message(value);
        }

        return;
      }

      trackEnvironment(value);
      trackSurface(value);
      current?.message(value);
    },
    malformed: reason => current?.malformed(reason),
    closed: onClosed
  });

  function replay({ listener, type, data }: { listener: TransportListener; type: string; data: Json }) {
    const id = nextReplayId;
    nextReplayId += 1;
    queueMicrotask(() =>
      listener.message({
        id,
        type,
        data
      })
    );
  }

  const transport: Transport<Frame> = {
    send(frame) {
      const response = responseFrameSchema.safeParse(frame);
      const isReplayAnswer = response.success && response.data.id >= FIRST_REPLAY_ID;
      if (!isReplayAnswer) {
        link.send(frame);
      }
    },
    listen(listener) {
      current = listener;
      listening.add(listener);
      const surfaces = isFirstRun ? [] : [...openSurfaces];
      // Before any surface, so the first frame a new run draws has the IDE's theme
      for (const [type, data] of isFirstRun ? [] : environment) {
        replay({
          listener,
          type,
          data
        });
      }

      isFirstRun = false;
      for (const surface of surfaces) {
        const file = surfaceFiles.get(surface);
        if (file !== undefined) {
          replay({
            listener,
            type: CustomEditorsMessageType.CUSTOM_EDITOR_FILE,
            data: file
          });
        }

        replay({
          listener,
          type: RenderingMessageType.SURFACE_OPENED,
          data: {
            surface
          }
        });
      }

      return () => {
        listening.delete(listener);
        const isStillCurrent = current === listener;
        if (isStillCurrent) {
          current = null;
        }
      };
    }
  };
  return transport;
}
