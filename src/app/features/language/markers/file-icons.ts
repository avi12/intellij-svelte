import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { IconProviderOptions } from "#src/pipeline/kinds/cosmetics/icon-provider.js";
import { FileIconsMessageType, iconAnswerSchema } from "#src/protocol/areas/language/document/file-icons.js";
import { ProviderKind } from "#src/protocol/areas/language/document/providers.js";

/**
 * Answers the host's `fileIcon` with a provider's icon.
 *
 * @example
 * runPlugin({ features: [iconProviderFeature({ status: icons })] });
 * @param providers - The icon providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function iconProviderFeature(providers: Readonly<Record<string, Pick<IconProviderOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "icon",
      providers,
      media: {
        link,
        refresh: ProviderKind.ICONS
      }
    });
    return link.onMessage(FileIconsMessageType.FILE_ICON, async ({ data: { provider, ...file } }) => {
      await connected;
      return answer({
        provider,
        schema: iconAnswerSchema,
        fallback: {
          icon: null
        },
        subject: file.path,
        call: async ({ run }) => ({ icon: (await run(file)) ?? null })
      });
    });
  };
}
