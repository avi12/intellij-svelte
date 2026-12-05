// `getScreenDetails`: the machine's screens, as the IDE sees them.

import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * The web's `getScreenDetails`, read when asked: call it again for what changed. `currentScreen` is the screen the
 * project's window is on, and no screen is known to be built in.
 *
 * @example
 *   const { screens, currentScreen } = await getScreenDetails();
 */
export async function getScreenDetails() {
  const { screens, currentIndex } = await ideLink().sendMessage(MessageType.READ_SCREENS);
  const detailed = screens.map(screen => ({
    ...screen,
    isInternal: false
  }));
  return {
    screens: detailed,
    currentScreen: detailed[currentIndex]
  };
}
