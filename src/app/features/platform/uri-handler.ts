import type { PluginFeatureContext } from "#src/app/feature.js";
import type { UriHandlerOptions } from "#src/pipeline/kinds/platform/uri-handler.js";
import { UriHandlerMessageType } from "#src/protocol/areas/platform/uri-handler.js";

/**
 * Answers the IDE's `jetbrains://<ide>/<plugin id>/...` links with the plugin's `run`, given each link as a `URL`.
 * What `run` throws travels back to the host, which shows its message to the user.
 *
 * @example
 * runPlugin({ features: [uriHandlerFeature({ run: url => openTodo(url.searchParams.get("id")) })] });
 * // jetbrains://webstorm/com.example.todo/open?id=7 now calls openTodo("7")
 * @param handler - What `uri-handler.ts` exports.
 * @returns The feature `runPlugin` attaches.
 */
export function uriHandlerFeature(handler: Pick<UriHandlerOptions, "run">) {
  return ({ link, connected }: PluginFeatureContext) =>
    link.onMessage(UriHandlerMessageType.HANDLE_URI, async ({ data: { url } }) => {
      await connected;
      await handler.run(new URL(url));
      return null;
    });
}
