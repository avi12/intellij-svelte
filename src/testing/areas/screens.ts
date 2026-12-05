import type { HostScreens } from "#src/protocol/areas/web/screens.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import type { FakeAreaContext } from "./context.ts";

/** What the fake IDE answers for getScreenDetails. */
export function screensFake({ host }: FakeAreaContext) {
  let screens: HostScreens = {
    screens: [],
    currentIndex: 0
  };
  host.onMessage(MessageType.READ_SCREENS, () => screens);
  return {
    /** The screens the machine has. */
    setScreens(next: HostScreens) {
      screens = next;
    }
  };
}
