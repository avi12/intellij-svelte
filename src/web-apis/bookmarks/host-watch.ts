import { ideLink } from "#src/ide/connection.js";
import type { WatchTopic } from "#src/protocol/areas/web/data/bookmarks.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * Asks the host to report a topic while anything holds it: every event of one topic shares the one watch.
 *
 * @returns `hold`, which starts the watch for the first holder and returns what releases it.
 */
export function createHostWatch({ topic, onStart }: { topic: WatchTopic; onStart?: () => void }) {
  let holders = 0;

  function watch(isWatching: boolean) {
    ideLink().notify(MessageType.WATCH_HOST, {
      topic,
      isWatching
    });
  }

  return function hold() {
    if (holders === 0) {
      watch(true);
      onStart?.();
    }

    holders++;

    return () => {
      holders--;

      if (holders === 0) {
        watch(false);
      }
    };
  };
}
