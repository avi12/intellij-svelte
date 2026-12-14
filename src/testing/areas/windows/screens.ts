import type { HostScreens } from "#src/protocol/areas/web/windows/screens.js";
import { ScreensMessageType } from "#src/protocol/areas/web/windows/screens.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

/** What the fake IDE answers for getScreenDetails. */
export function screensFake({ host }: FakeAreaContext) {
  let screens: HostScreens = {
    screens: [],
    currentIndex: 0
  };
  host.onMessage(ScreensMessageType.READ_SCREENS, () => screens);
  return {
    /** The screens the machine has. */
    setScreens(next: HostScreens) {
      screens = next;
    }
  };
}
