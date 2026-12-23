import { z } from "zod";

import { collectFileReads } from "#src/ide/media/file-reads.js";
import { errorText } from "#src/lib/errors.js";
import { CapabilityUnavailableError } from "#src/messaging/capability-error.js";
import type { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
import type { IdeLink } from "#src/protocol/link.js";

import { mediaWatchOf } from "./media-watch/for-link.ts";

const PROVIDER_TIMEOUT_MS = 10_000;
/** A process this young is still loading its modules and building its addons, so its first answers get this much longer. */
const STARTUP_GRACE_MS = 60_000;
const MS_PER_SECOND = 1000;

/** How long a provider may take: the default, and for a process that just started the rest of its startup grace too. */
function defaultTimeoutMs() {
  const startupLeft = Math.max(0, STARTUP_GRACE_MS - process.uptime() * MS_PER_SECOND);
  return PROVIDER_TIMEOUT_MS + startupLeft;
}

/** The error for a provider that did not answer in time. */
class ProviderTimeoutError extends Error {
  override readonly name: string = "ProviderTimeoutError";
}

async function withTimeout({ work, timeoutMs }: { work: () => unknown; timeoutMs: number }) {
  const expiry = Promise.withResolvers<never>();
  const timer = setTimeout(
    () => expiry.reject(new ProviderTimeoutError(`did not answer within ${timeoutMs} ms`)),
    timeoutMs
  );
  try {
    return await Promise.race<unknown>([Promise.resolve().then(work), expiry.promise]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs the providers of one language kind for the host's questions. A
 * provider that throws, takes too long or returns something its schema does
 * not accept is reported once (to stderr, which the IDE logs) and answered
 * for with the fallback, so one broken provider never breaks the link. One
 * that lacks a capability, such as the index, has nothing to say now: that is
 * no fault, so it is answered for in the same way and not reported.
 *
 * @param options - The kind's name for the report, its providers by entrypoint name, and how long one may take.
 * @returns A function that answers one question.
 */
export function createProviderRunner<Provider>({
  kind,
  providers,
  timeoutMs,
  media
}: {
  kind: string;
  providers: Readonly<Record<string, Provider>>;
  timeoutMs?: number;
  /**
   * Watches the files an answer reads (a picture, a video) and has the host ask this kind again when one changes:
   * the link to tell, and the kind of the host to refresh. Left out, nothing is watched.
   */
  media?: {
    link: IdeLink;
    refresh: ProviderKind;
  };
}) {
  const reported = new Set<string>();

  function report({ provider, reason }: { provider: string; reason: string }) {
    if (reported.has(provider)) {
      return;
    }

    reported.add(provider);
    console.error(`intellij-svelte: the ${kind} provider "${provider}" ${reason}`);
  }

  return async function answer<Schema extends z.ZodType>({
    provider,
    schema,
    fallback,
    call,
    scope,
    subject
  }: {
    provider: string;
    /** What the question is about when it is asked once per item and has no editor (a tree node's path): see `AnswerKey.subject`. */
    subject?: string | undefined;
    /** The path of the document the question is about: the answer's files are watched while its editor is open. */
    scope?: string | undefined;
    schema: Schema;
    fallback: z.output<Schema>;
    call(provider: Provider): unknown;
  }) {
    const found = providers[provider];
    if (found === undefined) {
      report({
        provider,
        reason: `is not part of the running plugin: build it again, or restart \`intellij-svelte dev\``
      });
      return fallback;
    }

    const watched =
      media === undefined
        ? undefined
        : {
            watch: mediaWatchOf(media.link),
            key: {
              kind: media.refresh,
              provider,
              scope,
              subject
            }
          };
    const { result, files } = collectFileReads(() =>
      withTimeout({
        work: () => call(found),
        timeoutMs: timeoutMs ?? defaultTimeoutMs()
      })
    );
    try {
      const parsed = schema.safeParse(await result);
      if (parsed.success) {
        watched?.watch.record({
          key: watched.key,
          files,
          answer: parsed.data
        });
        return parsed.data;
      }

      report({
        provider,
        reason: `returned something run() must not return:\n${z.prettifyError(parsed.error)}`
      });
    } catch (error) {
      if (!(error instanceof CapabilityUnavailableError)) {
        report({
          provider,
          reason: error instanceof ProviderTimeoutError ? error.message : `failed: ${errorText(error)}`
        });
      }
    }

    // A file that is there but did not read well is half written: what the provider last answered stays until it does
    const kept = watched?.watch.retain({
      key: watched.key,
      files
    });
    const keptAnswer = schema.safeParse(kept?.value);
    return kept !== undefined && keptAnswer.success ? keptAnswer.data : fallback;
  };
}
