import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import { errorText } from "#src/lib/errors.js";
import { DEFAULT_PREVIEW_TYPE } from "#src/pipeline/kinds/language/insight/previews.js";
import type {
  EditorPreviewsController,
  EditorPreviewsOptions,
  PreviewStyle
} from "#src/pipeline/kinds/language/insight/previews.js";
import type { LanguageDocument } from "#src/protocol/areas/language/document/language-document.js";
import { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";
import { previewItemsSchema, PreviewsMessageType } from "#src/protocol/areas/language/insight/previews.js";

import { toPreviewItems } from "./preview-items.ts";

/** One provider while it is attached: its controller, what answers for a document, and what detaches it. */
interface AttachedProvider {
  readonly options: EditorPreviewsOptions;
  itemsOf(document: LanguageDocument): Promise<ReturnType<typeof toPreviewItems>>;
  stop(): void;
}

/** Which documents are cleared until their next refresh. */
function createClearedSet() {
  let isAllCleared = false;
  const paths = new Set<string>();
  return {
    has: (path: string) => isAllCleared !== paths.has(path),
    clear(path?: string) {
      if (path === undefined) {
        isAllCleared = true;
        paths.clear();
        return;
      }

      if (isAllCleared) {
        paths.delete(path);
        return;
      }

      paths.add(path);
    },
    revive(path?: string) {
      if (path === undefined) {
        isAllCleared = false;
        paths.clear();
        return;
      }

      if (isAllCleared) {
        paths.add(path);
        return;
      }

      paths.delete(path);
    }
  };
}

function attach({ name, options, askAgain }: { name: string; options: EditorPreviewsOptions; askAgain: () => void }) {
  const types = new Map<string, PreviewStyle>([[DEFAULT_PREVIEW_TYPE, {}], ...Object.entries(options.types ?? {})]);
  const hasHover = options.hasHover ?? true;
  const cleared = createClearedSet();
  let isEnabled = options.isEnabled ?? true;

  async function previewsOf(document: LanguageDocument) {
    return isEnabled ? options.find(document, { hasHover }) : [];
  }

  const controller: EditorPreviewsController = {
    types,
    get enabled() {
      return isEnabled;
    },
    set enabled(value) {
      if (value === isEnabled) {
        return;
      }

      isEnabled = value;
      askAgain();
    },
    refresh(document) {
      cleared.revive(document?.path);
      askAgain();
    },
    clear(document) {
      cleared.clear(document?.path);
      askAgain();
    },
    previewsOf
  };

  const stops: (() => void)[] = [];
  try {
    const stopChanges = options.onDidChange?.(askAgain);
    if (stopChanges !== undefined) {
      stops.push(stopChanges);
    }

    options.onPreviews?.(controller);
  } catch (error) {
    console.error(`intellij-svelte: the previews provider "${name}" failed to start: ${errorText(error)}`);
  }

  const provider: AttachedProvider = {
    options,
    async itemsOf(document) {
      if (cleared.has(document.path)) {
        return [];
      }

      return toPreviewItems({
        previews: await previewsOf(document),
        types,
        length: document.text.length,
        hasHover
      });
    },
    stop() {
      for (const stop of stops) {
        stop();
      }
    }
  };
  return provider;
}

/**
 * Answers the host's `previews` with what a provider draws in a document, and keeps each provider's controller: a
 * provider replaced by a hot swap is detached (its `onDidChange` unsubscribed) and the new one attached.
 *
 * @example
 * runPlugin({ features: [previewsFeature({ colors: { filePatterns: ["*.css"], find: () => [] } })] });
 * @param providers - The previews providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function previewsFeature(providers: Readonly<Record<string, EditorPreviewsOptions>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "previews",
      providers,
      media: {
        link,
        refresh: ProviderKind.PREVIEWS
      }
    });
    const attached = new Map<string, AttachedProvider>();

    function askAgain() {
      link.notify(ProvidersMessageType.REFRESH_PROVIDERS, { kind: ProviderKind.PREVIEWS });
    }

    function sync() {
      for (const [name, provider] of attached) {
        if (providers[name] !== provider.options) {
          provider.stop();
          attached.delete(name);
        }
      }
      for (const [name, options] of Object.entries(providers)) {
        if (!attached.has(name)) {
          attached.set(
            name,
            attach({
              name,
              options,
              askAgain
            })
          );
        }
      }
    }

    void connected.then(sync);
    const stopAnswering = link.onMessage(PreviewsMessageType.PREVIEWS, async ({ data: { provider, ...document } }) => {
      await connected;
      sync();
      const found = attached.get(provider);
      return answer({
        provider,
        schema: previewItemsSchema,
        fallback: [],
        scope: document.path,
        call: () => found?.itemsOf(document) ?? []
      });
    });
    return () => {
      stopAnswering();
      for (const provider of attached.values()) {
        provider.stop();
      }
      attached.clear();
    };
  };
}
