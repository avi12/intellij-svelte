import { requestFrameSchema } from "#src/messaging/frame.js";
import type { Frame } from "#src/messaging/frame.js";
import type { Transport } from "#src/transport/transport.js";

/** How long a request waits for the edits before it: past this it is forwarded, and the code that runs answers it. */
const HOLD_LIMIT_MS = 5000;

/**
 * Wraps the link to the IDE so that its requests are answered by the code as it is now: one that arrives while an
 * edit is not yet applied waits for the swap, then goes on. Requests keep their order. Answers to the plugin's own
 * requests pass at once, since a swap under way may be waiting for one.
 *
 * @param options - The real link, what settles once the edits made so far are applied, and how long to wait for it.
 * @returns The link that holds requests.
 * @example
 *   const link = createCurrentTransport({ link: createStdioTransport<Frame>(), sync: runtime.sync });
 */
export function createCurrentTransport({
  link,
  sync,
  limit = HOLD_LIMIT_MS
}: {
  link: Transport<Frame>;
  sync: () => Promise<void>;
  limit?: number;
}) {
  /** Settles once every request before has been forwarded. */
  let forwarded: Promise<unknown> = Promise.resolve();

  async function current() {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const timer = setTimeout(() => resolve(undefined), limit);
    try {
      await Promise.race([sync(), promise]);
    } catch (error) {
      console.error(error);
    } finally {
      clearTimeout(timer);
    }
  }

  const transport: Transport<Frame> = {
    send: frame => link.send(frame),
    listen(listener) {
      return link.listen({
        message(value) {
          if (!requestFrameSchema.safeParse(value).success) {
            listener.message(value);
            return;
          }

          // Asked now, not when its turn comes: what changes later is for later requests
          forwarded = Promise.all([forwarded, current()]).then(() => listener.message(value));
        },
        malformed: reason => listener.malformed(reason),
        closed: () => listener.closed()
      });
    }
  };
  return transport;
}
