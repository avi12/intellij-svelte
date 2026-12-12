import type { RequestFrame, ResponseFrame } from "#src/messaging/frame.js";
import { jsonSchema } from "#src/messaging/json.js";
import type { TransportListener } from "#src/transport/transport.js";

/** Frames the link makes up are numbered from here, above what either side counts to; their answers stop at it. */
const FIRST_OWN_ID = 1_500_000_000;

/** Whether a frame, or the answer to one, was made up by the link, so the other side must not hear of it. */
export function isOwnId(id: number) {
  return id >= FIRST_OWN_ID;
}

/** Makes frames of the link's own, and says things to the running plugin as if the host did. */
export function createOwnFrames(listener: () => TransportListener | null) {
  let nextId = FIRST_OWN_ID;
  return {
    ownFrame({ type, data }: { type: string; data: unknown }) {
      const id = nextId;
      nextId += 1;
      return {
        id,
        type,
        data: jsonSchema.parse(data)
      };
    },
    /** Reaches the run that listens now, after what is being sent has been handled. */
    tell(frame: RequestFrame | ResponseFrame) {
      const target = listener();
      queueMicrotask(() => target?.message(jsonSchema.parse(frame)));
    }
  };
}

/** What `createOwnFrames` makes. */
export type OwnFrames = ReturnType<typeof createOwnFrames>;
