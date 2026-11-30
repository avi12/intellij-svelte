import { z } from "zod";

const PROVIDER_TIMEOUT_MS = 10_000;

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

function describe(error: unknown) {
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

/**
 * Runs the providers of one language kind for the host's questions. A
 * provider that throws, takes too long or returns something its schema does
 * not accept is reported once (to stderr, which the IDE logs) and answered
 * for with the fallback, so one broken provider never breaks the link.
 *
 * @param options - The kind's name for the report, its providers by entrypoint name, and how long one may take.
 * @returns A function that answers one question.
 */
export function createProviderRunner<Provider>({
  kind,
  providers,
  timeoutMs = PROVIDER_TIMEOUT_MS
}: {
  kind: string;
  providers: Readonly<Record<string, Provider>>;
  timeoutMs?: number;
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
    call
  }: {
    provider: string;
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

    try {
      const parsed = schema.safeParse(
        await withTimeout({
          work: () => call(found),
          timeoutMs
        })
      );
      if (parsed.success) {
        return parsed.data;
      }

      report({
        provider,
        reason: `returned something run() must not return:\n${z.prettifyError(parsed.error)}`
      });
    } catch (error) {
      report({
        provider,
        reason: error instanceof ProviderTimeoutError ? error.message : `failed: ${describe(error)}`
      });
    }

    return fallback;
  };
}
