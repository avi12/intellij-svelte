import type { PluginFeatureContext } from "#src/app/feature.js";
import { FilesMessageType } from "#src/protocol/areas/web/data/files.js";
import { document } from "#src/web-apis/page/document.js";

/** Keeps `document.visibilityState` and `document.hasFocus()` in step with the IDE's window. */
export function filesFeature({ link, connected }: PluginFeatureContext) {
  link.onMessage(FilesMessageType.WINDOW_STATE_CHANGED, ({ data }) => document.apply(data));

  async function readState() {
    await connected;
    document.apply(await link.sendMessage(FilesMessageType.READ_WINDOW_STATE));
  }

  // A plugin that stopped before the answer, or a test's host without one, keeps the state it has.
  readState().catch(() => {});
}
