import type { ChooseFiles, WindowState } from "#src/protocol/areas/web/data/files.js";
import { FilesMessageType } from "#src/protocol/areas/web/data/files.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";

/** What the fake IDE answers, and the moves a test can make, for the file chooser and the IDE's window. */
export function filesFake({ host, settle }: FakeAreaContext) {
  const choosers: ChooseFiles[] = [];
  let chosen: string[] = [];
  let windowState: WindowState = {
    isFocused: true,
    isVisible: true
  };
  host.onMessage(FilesMessageType.CHOOSE_FILES, ({ data }) => {
    choosers.push(data);
    return chosen;
  });
  host.onMessage(FilesMessageType.READ_WINDOW_STATE, () => windowState);

  return {
    /** Every file chooser the plugin showed, in order. */
    choosers,
    /** What the user picks in the next choosers: no path is a dialog that was closed. */
    chooseFiles(...paths: string[]) {
      chosen = paths;
    },
    /** The IDE's window loses or gains the focus, or is minimized. */
    async setWindowState(state: Partial<WindowState>) {
      windowState = {
        ...windowState,
        ...state
      };
      await host.sendMessage(FilesMessageType.WINDOW_STATE_CHANGED, windowState);
      await settle();
    }
  };
}
