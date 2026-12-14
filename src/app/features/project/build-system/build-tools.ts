import type { PluginFeatureContext } from "#src/app/feature.js";
import type { BuildToolOptions } from "#src/pipeline/kinds/project/build-tool.js";
import { BuildToolMessageType } from "#src/protocol/areas/project/build-tool.js";

/**
 * Tells the IDE which build tools the app has, and runs the reload of the one it asks for. A run that ends takes
 * its tools back, so one removed in a development run is gone from the IDE.
 *
 * @param tools - Each tool's export, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function buildToolsFeature(tools: Readonly<Record<string, BuildToolOptions>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    let isEnded = false;
    const stopListening = link.onMessage(
      BuildToolMessageType.RELOAD_BUILD_TOOL,
      async ({ data: { provider, ...reload } }) => {
        await connected;
        const tool = tools[provider];
        if (!tool) {
          throw new Error(`no build tool is named "${provider}": build the plugin again`);
        }

        await tool.reload(reload);
      }
    );
    async function announce() {
      await connected;

      if (isEnded) {
        return;
      }

      await link.sendMessage(BuildToolMessageType.SET_BUILD_TOOLS, {
        tools: Object.entries(tools).map(([provider, { name, settingsFiles }]) => ({
          provider,
          name,
          settingsFiles: [...settingsFiles]
        }))
      });
    }

    announce().catch(console.error);
    return () => {
      isEnded = true;
      stopListening();
      link.notify(BuildToolMessageType.SET_BUILD_TOOLS, { tools: [] });
    };
  };
}
