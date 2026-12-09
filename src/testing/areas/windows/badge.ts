import { MessageType } from "#src/protocol/names/message-type.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

/** What the fake IDE keeps for navigator.setAppBadge. */
export function badgeFake({ host }: FakeAreaContext) {
  const appBadges: (string | null)[] = [];
  host.onMessage(MessageType.SET_APP_BADGE, ({ data }) => {
    appBadges.push(data.text);
  });
  return {
    /** Every badge the plugin put on the IDE's icon, in order; `null` took it away. */
    appBadges
  };
}
