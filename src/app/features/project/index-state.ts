import type { PluginFeatureContext } from "#src/app/feature.js";
import { receiveIndexState } from "#src/ide/project/framework/index-state.js";
import { IndexesMessageType } from "#src/protocol/areas/navigation/indexes.js";

/**
 * Hears the project getting its index or losing it. Every plugin attaches it: the host reports whether or not anything
 * listens, and a report nobody takes is an error in its log.
 */
export function indexStateFeature({ link }: PluginFeatureContext) {
  link.onMessage(IndexesMessageType.INDEX_STATE_CHANGED, ({ data }) =>
    receiveIndexState({
      link,
      state: data
    })
  );
}
