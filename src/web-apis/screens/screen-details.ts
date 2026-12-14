// `getScreenDetails`: the machine's screens, as the IDE sees them.

import { ideLink } from "#src/ide/connection.js";
import { ScreensMessageType } from "#src/protocol/areas/web/windows/screens.js";

/**
 * The web's `getScreenDetails`, read when asked: call it again for what changed. `currentScreen` is the screen the
 * project's window is on, and no screen is known to be built in.
 *
 * @example
 *   const { screens, currentScreen } = await getScreenDetails();
 */
export async function getScreenDetails() {
  const { screens, currentIndex } = await ideLink().sendMessage(ScreensMessageType.READ_SCREENS);
  const detailed = screens.map(screen => ({
    ...screen,
    isInternal: false
  }));
  return {
    screens: detailed,
    currentScreen: detailed[currentIndex]
  };
}
