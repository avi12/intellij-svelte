import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { TypingRulesOptions } from "#src/pipeline/kinds/language/editing/typing.js";
import { typedAnswerSchema, TypingMessageType } from "#src/protocol/areas/language/completion/typing.js";

const NOTHING = { edits: [] };

/**
 * Answers the host's `typed` with the edits of a provider's `onTyped`. The next character typed in the same file
 * aborts the `signal` of the one before it, whose edits are then dropped.
 *
 * @example
 * runPlugin({ features: [typingFeature({ markdown: typing })] });
 * @param providers - The typing rules that have an `onTyped`, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function typingFeature(providers: Readonly<Record<string, Pick<TypingRulesOptions, "onTyped">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "typing",
      providers
    });
    const running = new Map<string, AbortController>();
    const stop = link.onMessage(TypingMessageType.TYPED, async ({ data: { provider, ...event } }) => {
      const key = `${provider}\n${event.path}`;
      running.get(key)?.abort();
      const controller = new AbortController();
      running.set(key, controller);
      await connected;
      const { signal } = controller;
      const result = await answer({
        provider,
        schema: typedAnswerSchema,
        fallback: NOTHING,
        async call({ onTyped }) {
          try {
            const edits = await onTyped?.(event, signal);
            return { edits: edits ?? [] };
          } catch (error) {
            if (signal.aborted) {
              return NOTHING;
            }

            throw error;
          }
        }
      });
      if (signal.aborted) {
        return NOTHING;
      }

      running.delete(key);
      return result;
    });
    return () => {
      for (const controller of running.values()) {
        controller.abort();
      }

      stop();
    };
  };
}
