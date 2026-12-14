import type { Frame, RequestFrame, ResponseFrame } from "#src/messaging/frame.js";
import { jsonSchema } from "#src/messaging/json.js";
import { EMBEDS_SCHEMAS } from "#src/protocol/areas/editor/embeds.js";
import { EmbedsMessageType } from "#src/protocol/areas/editor/embeds.js";
import { RenderingMessageType } from "#src/protocol/areas/ui/rendering.js";
import { NO_ROOT, OpKind } from "#src/protocol/names/ops.js";
import type { Transport } from "#src/transport/transport.js";

import type { createKeptEmbeds } from "./embeds.ts";
import type { createHandover } from "./handover.ts";
import { type HostMirror, idsIn, type Placement, shapeOf } from "./mirror.ts";
import type { OwnFrames } from "./own-frames.ts";

// What the link does with the messages about embeds, so that a run that mounts one the host already shows takes it
// over without the host hearing of it.

/** Answers, forwards and records what the plugin asks of embeds. */
export function createEmbedTraffic({
  link,
  mirror,
  embeds,
  handover,
  frames: { ownFrame, tell }
}: {
  link: Transport<Frame>;
  mirror: HostMirror;
  embeds: ReturnType<typeof createKeptEmbeds>;
  handover: ReturnType<typeof createHandover>;
  frames: OwnFrames;
}) {
  /** The embeds asked of the host and not yet answered, by the request's id. */
  const placing = new Map<
    number,
    {
      surface: string;
      placement: Placement;
    }
  >();

  function place(frame: RequestFrame) {
    const { surface, ...placement } = EMBEDS_SCHEMAS[EmbedsMessageType.EMBED_SURFACE].data.parse(frame.data);
    const claimed = embeds.claim({
      surface,
      placement
    });
    if (!claimed) {
      const host = embeds.reserve(surface);
      placing.set(frame.id, {
        surface: host,
        placement
      });
      link.send({
        ...frame,
        data: jsonSchema.parse({
          ...placement,
          surface: host
        })
      });
      return;
    }

    handover.expect(claimed.surface);
    const { embedId } = claimed;
    const hasMoved =
      claimed.placement.afterLine !== placement.afterLine ||
      claimed.placement.keepInViewFromLine !== placement.keepInViewFromLine;
    if (hasMoved) {
      link.send(
        ownFrame({
          type: EmbedsMessageType.MOVE_EMBED,
          data: {
            embedId,
            afterLine: placement.afterLine,
            keepInViewFromLine: placement.keepInViewFromLine
          }
        })
      );
    }

    tell({
      id: frame.id,
      response: {
        embedId
      }
    });
    tell(
      ownFrame({
        type: RenderingMessageType.SURFACE_OPENED,
        data: {
          surface
        }
      })
    );
  }

  function move(frame: RequestFrame) {
    const { embedId, path, afterLine, keepInViewFromLine } = EMBEDS_SCHEMAS[EmbedsMessageType.MOVE_EMBED].data.parse(
      frame.data
    );
    const embed = mirror.embeds.get(embedId);
    if (embed) {
      embed.placement = {
        ...embed.placement,
        path: path ?? embed.placement.path,
        afterLine,
        keepInViewFromLine
      };
    }

    link.send(frame);
  }

  function answered({ id, response }: ResponseFrame) {
    const asked = placing.get(id);
    if (!asked) {
      return;
    }

    placing.delete(id);
    const embed = EMBEDS_SCHEMAS[EmbedsMessageType.EMBED_SURFACE].returns.safeParse(response);
    if (embed.success) {
      mirror.embeds.set(embed.data.embedId, asked);
    }
  }

  function removeUnclaimed() {
    for (const { embedId, surface } of embeds.takeUnclaimed()) {
      const shown = shapeOf({
        widgets: mirror.widgets,
        id: mirror.roots.get(surface) ?? NO_ROOT,
        offset: 0
      });
      mirror.roots.delete(surface);
      link.send(
        ownFrame({
          type: EmbedsMessageType.DISPOSE_EMBED,
          data: {
            embedId
          }
        })
      );
      const ops = (shown ? idsIn(shown) : []).map(id => {
        mirror.widgets.delete(id);
        mirror.reports.delete(id);
        return {
          op: OpKind.DISPOSE,
          id
        };
      });
      link.send(
        ownFrame({
          type: RenderingMessageType.COMMIT,
          data: {
            ops
          }
        })
      );
    }
  }

  return {
    place,
    move,
    answered,
    removeUnclaimed,
    dispose(frame: RequestFrame) {
      embeds.remove(EMBEDS_SCHEMAS[EmbedsMessageType.DISPOSE_EMBED].data.parse(frame.data).embedId);
      link.send(frame);
    },
    restart() {
      placing.clear();
      embeds.restart();
    }
  };
}
