import type { PluginFeatureContext } from "#src/app/feature.js";
import { createProviderRunner } from "#src/app/features/language/provider-runner.js";
import type { InlineCompletionOptions } from "#src/pipeline/kinds/language/completion/inline-completion.js";
import {
  inlineChunkSchema,
  InlineCompletionMessageType
} from "#src/protocol/areas/language/completion/inline-completion.js";

const NOTHING = {
  text: null,
  isDone: true
};

/** One suggestion being made: what cancels it, and the pieces still to come. */
interface Running {
  readonly provider: string;
  readonly controller: AbortController;
  chunks?: AsyncIterator<string>;
}

function isStream(value: unknown): value is AsyncIterable<string> {
  return typeof value === "object" && value !== null && Symbol.asyncIterator in value;
}

async function nextChunk(chunks: AsyncIterator<string>) {
  const { done, value } = await chunks.next();
  return done === true
    ? NOTHING
    : {
        text: value,
        isDone: false
      };
}

/**
 * Answers the host's questions for ghost text. A provider's `signal` aborts when the host cancels (the user typed on,
 * moved or dismissed the suggestion), when it fails or takes too long, and when the feature stops.
 *
 * @example
 * runPlugin({ features: [inlineCompletionFeature({ words: inlineCompletion })] });
 * @param providers - The inline completion providers, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function inlineCompletionFeature(providers: Readonly<Record<string, Pick<InlineCompletionOptions, "run">>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const answer = createProviderRunner({
      kind: "inline completion",
      providers
    });
    const running = new Map<string, Running>();

    function cancel(requestId: string) {
      const found = running.get(requestId);
      if (found === undefined) {
        return;
      }

      running.delete(requestId);
      found.controller.abort();
      // A generator ends at its next `yield`; one that cannot end has nothing left to tell
      found.chunks?.return?.().catch(() => {});
    }

    /** Takes one step of a suggestion; what a cancelled one does or throws is no error. */
    async function step({ requestId, take }: { requestId: string; take(running: Running): Promise<unknown> }) {
      const found = running.get(requestId);
      if (found === undefined) {
        return NOTHING;
      }

      const { signal } = found.controller;
      const chunk = await answer({
        provider: found.provider,
        schema: inlineChunkSchema,
        fallback: NOTHING,
        async call() {
          try {
            return await take(found);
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

      if (chunk === NOTHING) {
        cancel(requestId);
      } else if (chunk.isDone) {
        running.delete(requestId);
      }

      return chunk;
    }

    const stops = [
      link.onMessage(
        InlineCompletionMessageType.INLINE_COMPLETE,
        async ({ data: { provider, requestId, ...position } }) => {
          // Kept before anything is awaited, so a cancel that follows at once finds it
          const started: Running = {
            provider,
            controller: new AbortController()
          };
          running.set(requestId, started);
          await connected;
          return step({
            requestId,
            async take() {
              const result: unknown = await providers[provider]?.run(position, started.controller.signal);
              if (!isStream(result)) {
                return {
                  text: result ?? null,
                  isDone: true
                };
              }

              started.chunks = result[Symbol.asyncIterator]();
              return nextChunk(started.chunks);
            }
          });
        }
      ),
      link.onMessage(InlineCompletionMessageType.NEXT_INLINE_COMPLETION, ({ data: { requestId } }) =>
        step({
          requestId,
          take: async ({ chunks }) => (chunks === undefined ? NOTHING : nextChunk(chunks))
        })
      ),
      link.onMessage(InlineCompletionMessageType.CANCEL_INLINE_COMPLETION, ({ data: { requestId } }) =>
        cancel(requestId)
      )
    ];
    return () => {
      for (const requestId of running.keys()) {
        cancel(requestId);
      }

      for (const stop of stops) {
        stop();
      }
    };
  };
}
